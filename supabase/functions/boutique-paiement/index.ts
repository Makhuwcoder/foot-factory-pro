import { handle } from './handler.js';
Deno.serve((req: Request) => handle(req, (k: string) => Deno.env.get(k), fetch));
