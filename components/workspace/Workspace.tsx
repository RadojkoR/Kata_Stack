"use client";

import { loader } from "@monaco-editor/react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Group, Panel, Separator, useDefaultLayout, usePanelRef } from "react-resizable-panels";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { clearDraft, loadDraft, saveDraft } from "@/lib/drafts";
import { changedFiles, joinForAttempt, packEdits, unpackEdits, type Edits, type WorkspaceFile } from "@/lib/files";
import { createMonacoTypeChecker } from "@/lib/monaco/setup";
import { createSolutionViewer, type SolutionViewer } from "@/lib/monaco/solution-view";
import { interpolate } from "@/lib/runner/messages";
import { createBrowserWorker, createExpressWorker, createSqlWorkers, newExpressPgWorker } from "@/lib/runner/browser-worker";
import { createReactFrame } from "@/lib/runner/react/frame";
import { applyFiles, bundleFiles } from "@/lib/runner/bundle";
import { transpileJsx, transpileReactModule } from "@/lib/runner/transpile";
import { runCode, UnsupportedRuntimeError, type RunnerDeps } from "@/lib/runner";
import { allPassed, type LogEntry } from "@/lib/runner/types";
import { getProgressStore } from "@/lib/storage";
import { createSafeStorage } from "@/lib/storage/browser";
import { useExerciseProgress } from "@/lib/storage/use-progress";
import { useTheme } from "@/lib/use-theme";
import type { Runtime } from "@/types/exercise";
import { isSolved } from "@/types/progress";
import { CodeEditor, type CodeEditorHandle } from "./CodeEditor";
import { FileTabs } from "./FileTabs";
import { NotesPanel } from "./NotesPanel";
import { SolutionsPanel, type ActiveStep, type WorkspaceSolution } from "./SolutionsPanel";
import { OutputConsole } from "./OutputConsole";
import { ReactPanel, type Preview } from "./ReactPanel";
import { SqlPanel } from "./SqlPanel";
import { SimpleMarkdown } from "./SimpleMarkdown";
import { TestResults, type Outcome } from "./TestResults";
import { TopBar } from "./TopBar";

export type WorkspaceExercise = {
  id: string;
  title: string;
  description: string;
  /** Oblast, nivo i tagovi, već prevedeni. */
  meta: string[];
  runtime: Runtime;
  /** Klasičan zadatak ima jedan fajl bez imena, a tiket ceo mali projekat. */
  files: WorkspaceFile[];
  tests: string;
  hiddenTests?: string;
  /** React: element za živi prikaz. */
  preview?: string;
  solutions: WorkspaceSolution[];
};

type Props = {
  exercise: WorkspaceExercise;
  locale: Locale;
  backHref: string;
  /** Sledeći zadatak u istom nivou; na poslednjem ga nema. */
  nextHref?: string;
  labels: Dictionary["workspace"];
  runnerLabels: Dictionary["runner"];
};

const DRAFT_SAVE_DELAY_MS = 500;
const NO_EDITS: Edits = {};

const subscribeNothing = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

/** Traka iznad editora dok je otvoreno rešenje: gde smo, navigacija kroz korake i povratak na moj kod. */
function ViewingBar({
  view,
  solutions,
  labels,
  onMove,
  onClose,
}: {
  view: ActiveStep;
  solutions: WorkspaceSolution[];
  labels: Dictionary["workspace"];
  onMove: (delta: number) => void;
  onClose: () => void;
}) {
  const solution = solutions[view.solution];
  const steps = solution?.steps ?? [];
  const step = steps[view.step];
  if (!solution || !step) return null;

  const lines =
    step.from === step.to
      ? interpolate(labels.linesOne, { from: step.from })
      : interpolate(labels.linesRange, { from: step.from, to: step.to });
  const place = step.file ? `${step.file} · ${lines}` : lines;
  const nav =
    "rounded border border-blue-500/40 px-2 py-0.5 text-sm hover:bg-blue-500/10 disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center gap-2 border-b border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-sm"
    >
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">
          {interpolate(labels.viewingSolution, { n: view.solution + 1, label: solution.label })}
        </span>
        <span className="text-zinc-500">
          {" · "}
          {place}
          {" · "}
          {interpolate(labels.stepOf, { i: view.step + 1, n: steps.length })}
        </span>
      </span>
      <button type="button" className={nav} disabled={view.step === 0} onClick={() => onMove(-1)} aria-label={labels.prevStep}>
        ‹
      </button>
      <button
        type="button"
        className={nav}
        disabled={view.step === steps.length - 1}
        onClick={() => onMove(1)}
        aria-label={labels.nextStep}
      >
        ›
      </button>
      <button type="button" className={`${nav} border-blue-500`} onClick={onClose}>
        {labels.backToMyCode}
      </button>
    </div>
  );
}

const resizeHandle =
  "bg-zinc-200 transition-colors hover:bg-blue-500 data-[separator=active]:bg-blue-500 dark:bg-zinc-800 data-[orientation=vertical]:w-px";

export function Workspace({ exercise, locale, backHref, nextHref, labels, runnerLabels }: Props) {
  const isClient = useIsClient();
  const theme = useTheme();
  const storage = useMemo(() => createSafeStorage(), []);
  const progress = useExerciseProgress(exercise.id);

  // Kod se čita tek na klijentu (localStorage), pa se editor iscrtava posle toga.
  const { files } = exercise;
  const isTicket = files[0].name !== "";
  // Tiketi, i zadaci kojima je uz kod dodat opis baze.
  const hasTabs = files.length > 1 || isTicket;
  const initialEdits = useMemo<Edits | null>(
    () => (isClient ? unpackEdits(files, loadDraft(storage, exercise.id)) : null),
    [isClient, storage, exercise.id, files],
  );

  const horizontal = useDefaultLayout({ id: "workspace-h", storage });
  const vertical = useDefaultLayout({ id: "workspace-v", storage });
  const taskPanel = usePanelRef();
  const feedbackPanel = usePanelRef();
  const consolePanel = usePanelRef();

  const [edited, setEdited] = useState<Edits | null>(null);
  const edits = edited ?? initialEdits ?? NO_EDITS;
  const [activeName, setActiveName] = useState(files[0].name);
  const activeFile = files.find((f) => f.name === activeName) ?? files[0];
  const setCode = (code: string) => setEdited({ ...edits, [activeFile.name]: code });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [running, setRunning] = useState<"run" | "submit" | null>(null);
  const [resetArmed, setResetArmed] = useState(false);
  const [focus, setFocus] = useState(false);
  const [solved, setSolved] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<"task" | "solutions" | "notes">("task");

  // Rešenje je vidljivo kad je zadatak rešen ili kad je rešenje već otvoreno (nivo pomoći 3).
  const solutionUnlocked = isSolved(progress) || progress?.hintLevel === 3;

  const editorRef = useRef<CodeEditorHandle | null>(null);
  const viewerRef = useRef<SolutionViewer | null>(null);
  const [editorReady, setEditorReady] = useState(false);
  // Korak rešenja koji je otvoren u editoru (kod rešenja, samo za čitanje, sa objašnjenjem ispod linija).
  const [view, setView] = useState<ActiveStep | null>(null);
  const openedAt = useRef(0);
  const isSql = exercise.runtime === "sql";
  const isReact = exercise.runtime === "iframe-react";
  const isPg = exercise.runtime === "express-pg";
  // Jezik samog zadatka; otvoren fajl može da bude i `schema.sql`.
  const mainLanguage = isSql
    ? "pgsql"
    : exercise.runtime === "worker-ts" || exercise.runtime === "types"
      ? "typescript"
      : "javascript";
  const language = activeFile.name.endsWith(".sql") ? "pgsql" : mainLanguage;
  const extension = isReact ? "jsx" : { pgsql: "sql", javascript: "js", typescript: "ts" }[mainLanguage];
  const modelPath = (name: string) => `file:///exercises/${exercise.id}${name === "" ? `.${extension}` : `/${name}`}`;
  const [preview, setPreview] = useState<Preview | null>(null);

  useEffect(() => {
    openedAt.current = Date.now();
  }, [exercise.id]);

  // Prikaz koraka u editoru prati stanje `view`; kad je `null`, vraća se korisnikov kod.
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!editorReady || !viewer) return;
    if (!view) {
      viewer.exit();
      return;
    }
    const solution = exercise.solutions[view.solution];
    const step = solution?.steps?.[view.step];
    const file = solution?.files.find((f) => f.name === (step?.file ?? ""));
    if (!solution || !step || !file) return;
    viewer.show({
      code: file.code,
      language: file.name.endsWith(".sql") ? "pgsql" : file.name === "" ? mainLanguage : "javascript",
      path: `file:///solutions/${exercise.id}-${view.solution}${file.name === "" ? `.${extension}` : `/${file.name}`}`,
      from: step.from,
      to: step.to,
      text: step.text,
    });
  }, [view, editorReady, exercise, mainLanguage, extension]);

  // Pri napuštanju stranice vraća se korisnikov model, da ne ostane otvoren model rešenja.
  useEffect(
    () => () => {
      viewerRef.current?.exit();
    },
    [],
  );

  /** Zatvara pregled rešenja odmah (a ne tek posle sledećeg renderovanja), pre radnji nad korisnikovim kodom. */
  const closeView = useCallback(() => {
    viewerRef.current?.exit();
    setView(null);
  }, []);

  const moveStep = useCallback(
    (delta: number) => {
      setView((v) => {
        const steps = v ? exercise.solutions[v.solution]?.steps : undefined;
        if (!v || !steps) return v;
        const step = Math.min(steps.length - 1, Math.max(0, v.step + delta));
        return { ...v, step };
      });
    },
    [exercise.solutions],
  );

  // --- tajmer: staje kad je zadatak rešen
  useEffect(() => {
    if (solved) return;
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [solved]);

  // --- nacrt koda: čuva se sa zakašnjenjem; kod jednak početnom nema nacrt
  useEffect(() => {
    if (edited === null) return;
    const id = setTimeout(() => {
      const draft = packEdits(files, edited);
      if (draft === null) clearDraft(storage, exercise.id);
      else saveDraft(storage, exercise.id, draft);
    }, DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(id);
  }, [edited, storage, exercise.id, files]);

  // Modeli ostaju u editoru dok se prelazi sa fajla na fajl (istorija izmena), a ovde se gase.
  useEffect(() => {
    if (!hasTabs) return;
    const main = `/exercises/${exercise.id}.${extension}`;
    const prefix = `/exercises/${exercise.id}/`;
    return () => {
      for (const model of editorRef.current?.monaco.editor.getModels() ?? []) {
        if (model.uri.path === main || model.uri.path.startsWith(prefix)) model.dispose();
      }
    };
  }, [hasTabs, exercise.id, extension]);

  const [sqlWorkers] = useState(() => createSqlWorkers());
  const [pgWorkers] = useState(() => createSqlWorkers(newExpressPgWorker));
  const deps = useMemo<RunnerDeps>(
    () => ({
      createWorker: createBrowserWorker,
      typeCheck: createMonacoTypeChecker(() => loader.init()),
      createSqlWorker: sqlWorkers.create,
      createExpressWorker,
      createExpressPgWorker: pgWorkers.create,
      createReactFrame,
    }),
    [sqlWorkers, pgWorkers],
  );

  // Baza se učitava samo na zadacima koji je koriste, odmah po otvaranju, da prvo pokretanje ne čeka.
  useEffect(() => {
    const workers = isSql ? sqlWorkers : isPg ? pgWorkers : null;
    if (!workers) return;
    workers.warmUp();
    return () => workers.dispose();
  }, [isSql, isPg, sqlWorkers, pgWorkers]);

  const run = useCallback(
    async (kind: "run" | "submit") => {
      if (running) return;
      setRunning(kind);
      setNotice(null);
      try {
        // Dok je otvoreno rešenje u editoru, izvršava se korisnikov kod, ne kod rešenja.
        const shown = viewerRef.current?.getUserCode() ?? editorRef.current?.editor.getValue();
        const submitted = shown === undefined ? edits : { ...edits, [activeFile.name]: shown };
        const submittedCode = joinForAttempt(files, submitted);
        const submittedFiles = isTicket
          ? applyFiles(files.filter((f) => !f.readonly), changedFiles(files, submitted))
          : undefined;
        const result = await runCode(
          exercise.runtime,
          {
            code: submittedCode,
            files: submittedFiles,
            tests: exercise.tests,
            hiddenTests: kind === "submit" ? exercise.hiddenTests : undefined,
          },
          deps,
        );
        setOutcome({ kind, result });
        // Kod koji se ne prevodi ili ne staje se ne prikazuje.
        if (exercise.preview) {
          const element = exercise.preview;
          const ok = result.error?.code !== "transpile" && !result.timedOut;
          const source = () =>
            submittedFiles
              ? bundleFiles(submittedFiles.map((f) => ({ ...f, code: transpileReactModule(f.code) })))
              : transpileReactModule(submittedCode);
          setPreview((p) =>
            ok ? { run: (p?.run ?? 0) + 1, code: source(), element: transpileJsx(element) } : null,
          );
        }
        // Pokušaj se beleži u napredak; uspešan Submit označava zadatak kao rešen.
        void getProgressStore().recordAttempt({
          exerciseId: exercise.id,
          kind,
          passed: allPassed(result),
          durationMs: Math.max(0, Date.now() - openedAt.current),
          code: submittedCode,
        });
        setLogs(result.logs);
        if (kind === "submit" && allPassed(result)) setSolved(true);
        if ((result.logs.length > 0 || result.sql || exercise.preview) && consolePanel.current?.isCollapsed()) consolePanel.current.expand();
      } catch (e) {
        setNotice(e instanceof UnsupportedRuntimeError ? labels.unsupportedRuntime : String(e));
      } finally {
        setRunning(null);
      }
    },
    [running, exercise, files, isTicket, edits, activeFile.name, deps, labels.unsupportedRuntime, consolePanel],
  );

  const toggleFocus = useCallback(() => {
    setFocus((was) => {
      for (const ref of [taskPanel, feedbackPanel, consolePanel]) {
        if (was) ref.current?.expand();
        else ref.current?.collapse();
      }
      return !was;
    });
  }, [taskPanel, feedbackPanel, consolePanel]);

  const reset = useCallback(() => {
    if (!resetArmed) {
      setResetArmed(true);
      setTimeout(() => setResetArmed(false), 3000);
      return;
    }
    setResetArmed(false);
    closeView();
    // Svi modeli se vraćaju, i oni koji trenutno nisu otvoreni.
    const monaco = editorRef.current?.monaco;
    for (const f of files) {
      const name = f.name === "" ? `.${extension}` : `/${f.name}`;
      monaco?.editor.getModel(monaco.Uri.parse(`file:///exercises/${exercise.id}${name}`))?.setValue(f.code);
    }
    setEdited({});
    clearDraft(storage, exercise.id);
    setOutcome(null);
    setLogs([]);
    setSolved(false);
  }, [resetArmed, files, extension, exercise.id, storage, closeView]);

  const format = useCallback(async () => {
    const handle = editorRef.current;
    if (!handle || activeFile.readonly) return;
    closeView();
    try {
      const [prettier, babel, estree, typescript] = await Promise.all([
        import("prettier/standalone"),
        import("prettier/plugins/babel"),
        import("prettier/plugins/estree"),
        import("prettier/plugins/typescript"),
      ]);
      const formatted = await prettier.format(handle.editor.getValue(), {
        parser: language === "typescript" ? "typescript" : "babel",
        plugins: [babel, estree, typescript],
      });
      const model = handle.editor.getModel();
      if (model) handle.editor.executeEdits("prettier", [{ range: model.getFullModelRange(), text: formatted }]);
      setNotice(null);
    } catch {
      setNotice(labels.formatFailed);
    }
  }, [language, activeFile.readonly, labels.formatFailed, closeView]);

  const gotoLine = useCallback(
    (line: number) => {
      const editor = editorRef.current?.editor;
      if (!editor) return;
      closeView(); // brojevi linija iz grešaka odnose se na korisnikov kod
      editor.revealLineInCenter(line);
      editor.setPosition({ lineNumber: line, column: 1 });
      editor.focus();
    },
    [closeView],
  );

  // Prečice van editora (unutar editora ih registruje CodeEditor).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "Enter") {
        e.preventDefault();
        void run(e.shiftKey ? "submit" : "run");
      } else if (e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFocus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, toggleFocus]);

  return (
    <div className="flex h-[calc(100dvh-3rem)] min-h-0 flex-col">
      <TopBar
        title={exercise.title}
        backHref={backHref}
        nextHref={nextHref}
        labels={labels}
        running={running}
        resetArmed={resetArmed}
        focus={focus}
        solved={solved || isSolved(progress)}
        helped={progress?.status === "solved_with_help"}
        elapsedSeconds={elapsed}
        onRun={() => void run("run")}
        onSubmit={() => void run("submit")}
        onReset={reset}
        onFormat={language === "pgsql" ? undefined : () => void format()}
        onToggleFocus={toggleFocus}
      />
      {notice && (
        <p role="status" className="shrink-0 bg-amber-500/10 px-3 py-1 text-sm text-amber-700 dark:text-amber-300">
          {notice}
        </p>
      )}

      {initialEdits === null ? (
        <div className="p-4 text-sm text-zinc-500">{labels.loading}</div>
      ) : (
        <Group
          orientation="horizontal"
          id="workspace-h"
          className="min-h-0 flex-1"
          defaultLayout={horizontal.defaultLayout}
          onLayoutChanged={horizontal.onLayoutChanged}
        >
          <Panel id="task" panelRef={taskPanel} collapsible collapsedSize={0} minSize="15%" defaultSize="25%">
            <div className="flex h-full min-h-0 flex-col">
              <div role="tablist" className="flex shrink-0 gap-1 border-b border-zinc-200 px-2 dark:border-zinc-800">
                {(["task", "solutions", "notes"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={`px-2 py-1.5 text-xs font-semibold uppercase tracking-wide ${
                      tab === t ? "border-b-2 border-blue-500" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                    }`}
                  >
                    {t === "task" ? labels.tabTask : t === "solutions" ? labels.tabSolutions : labels.tabNotes}
                  </button>
                ))}
              </div>
              <section hidden={tab !== "task"} aria-label={labels.tabTask} className="min-h-0 flex-1 overflow-auto p-4">
                <p className="mb-3 text-xs text-zinc-500">{exercise.meta.join(" · ")}</p>
                <SimpleMarkdown source={exercise.description} />
              </section>
              <section
                hidden={tab !== "solutions"}
                aria-label={labels.tabSolutions}
                className="min-h-0 flex-1 overflow-auto p-4"
              >
                <SolutionsPanel
                  solutions={exercise.solutions}
                  activeStep={view}
                  onOpenStep={(solution, step) => setView({ solution, step })}
                  unlocked={solutionUnlocked}
                  helped={progress?.status === "solved_with_help" || (!isSolved(progress) && progress?.hintLevel === 3)}
                  onReveal={() => void getProgressStore().markSolutionViewed(exercise.id)}
                  labels={labels}
                />
              </section>
              <section hidden={tab !== "notes"} aria-label={labels.tabNotes} className="min-h-0 flex-1 p-3">
                <NotesPanel
                  exerciseId={exercise.id}
                  initialNotes={progress?.notes ?? ""}
                  label={labels.tabNotes}
                  placeholder={labels.notesPlaceholder}
                />
              </section>
            </div>
          </Panel>
          <Separator className={resizeHandle} />

          <Panel id="editor" minSize="30%" defaultSize="45%">
            <Group
              orientation="vertical"
              id="workspace-v"
              defaultLayout={vertical.defaultLayout}
              onLayoutChanged={vertical.onLayoutChanged}
            >
              <Panel id="code" minSize="30%" defaultSize="75%">
                <div className="flex h-full min-h-0 flex-col">
                  {hasTabs && (
                    <FileTabs
                      files={files}
                      mainName={`app.${extension}`}
                      active={view ? (exercise.solutions[view.solution]?.steps?.[view.step]?.file ?? files[0].name) : activeFile.name}
                      changed={new Set(changedFiles(files, edits).map((f) => f.name))}
                      onSelect={(name) => {
                        closeView();
                        setActiveName(name);
                      }}
                      labels={labels}
                    />
                  )}
                  {view && (
                    <ViewingBar
                      view={view}
                      solutions={exercise.solutions}
                      labels={labels}
                      onMove={moveStep}
                      onClose={closeView}
                    />
                  )}
                  <div className="min-h-0 flex-1">
                    <CodeEditor
                      path={modelPath(activeFile.name)}
                      language={language}
                      initialValue={edits[activeFile.name] ?? activeFile.code}
                      readOnly={activeFile.readonly}
                      theme={theme}
                      loadingLabel={labels.loading}
                      onChange={setCode}
                      onReady={(handle) => {
                        editorRef.current = handle;
                        viewerRef.current = createSolutionViewer(handle);
                        setEditorReady(true);
                      }}
                      onRun={() => void run("run")}
                      onSubmit={() => void run("submit")}
                      onToggleFocus={toggleFocus}
                    />
                  </div>
                </div>
              </Panel>
              <Separator className={`${resizeHandle} h-px data-[orientation=horizontal]:h-px`} />
              <Panel id="console" panelRef={consolePanel} collapsible collapsedSize={0} minSize="10%" defaultSize="25%">
                {isSql ? (
                  <SqlPanel output={outcome?.result.sql} labels={labels.sql} />
                ) : isReact ? (
                  <ReactPanel preview={preview} logs={logs} labels={labels} />
                ) : (
                  <OutputConsole title={labels.console} emptyLabel={labels.consoleEmpty} logs={logs} />
                )}
              </Panel>
            </Group>
          </Panel>

          <Separator className={resizeHandle} />
          <Panel id="feedback" panelRef={feedbackPanel} collapsible collapsedSize={0} minSize="15%" defaultSize="30%">
            <TestResults
              title={labels.tabTests}
              outcome={outcome}
              locale={locale}
              labels={labels}
              runnerLabels={runnerLabels}
              onGotoLine={gotoLine}
            />
          </Panel>
        </Group>
      )}
    </div>
  );
}
