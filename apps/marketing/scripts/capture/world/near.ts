/** This computer's own threads, beside the other one's. */
import { TEAPOT_THREADS } from "./teapot";

/** The first screen's, with nothing going on in them. */
export const NEAR_THREADS = TEAPOT_THREADS.map(({ live: _, ...thread }) => thread);
