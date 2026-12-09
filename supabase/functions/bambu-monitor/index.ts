import {handle} from './api.ts'
Deno.serve(req => handle(req))
