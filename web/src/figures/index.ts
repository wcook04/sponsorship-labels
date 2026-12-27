// The paper's figures, drawn live. Each fills the width that it is given and is as high as it needs to be.
import type { ComponentType } from "react";
import { Cottage } from "./Cottage";
import { Message, OpenModels, Promoted, Results, SignTest } from "./drawings";
import { PairsFigure } from "./Pairs";
import { Prompts } from "./Prompts";
import { Summaries } from "./Summaries";
export interface DrawingProps { /** The case that the open replies show, to be marked in the figure. */ lit?: string }
/** By the number of the figure in the paper. */
export const FIGURES: Record<string, ComponentType<DrawingProps>> = { 1: Cottage, 2: PairsFigure, 3: Summaries, 4: Prompts };
/** Small drawings that stand in a note, by name. */
export const DRAWINGS: Record<string, ComponentType<DrawingProps>> = { "open-models": OpenModels, "sign-test": SignTest, promoted: Promoted, message: Message, results: Results };
