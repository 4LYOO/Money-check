/** Point d'entrée Cloudflare Worker. */
import { handle, type Env } from './relay'

export default {
  fetch(request: Request, env: Env) {
    return handle(request, env)
  },
}
