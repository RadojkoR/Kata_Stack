import express from "express";
import type { ExtraGlobals } from "../execute";
import { createRequest, type Transport } from "./request";

/** Šta Express zadatak vidi pored `test` i `expect`: `require("express")` i `request(app)`. */
export const expressGlobals =
  (transport: Transport): ExtraGlobals =>
  ({ console, isHidden }) => ({
    require: (name: string) => {
      if (name === "express") return express;
      throw new Error(`Cannot find module '${name}'`);
    },
    // Zahtevi iz vidljivih testova se ispisuju u konzoli; skriveni ne smeju da se otkriju.
    request: createRequest(transport, (line) => {
      if (!isHidden()) console.log(line);
    }),
  });
