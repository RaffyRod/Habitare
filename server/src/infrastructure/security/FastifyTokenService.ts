import type { FastifyInstance } from "fastify";
import type { AuthTokenPayload, TokenService } from "../../domain/security.js";

/**
 * Adapter around Fastify JWT — keeps domain free of framework types
 * except at composition boundary.
 */
export class FastifyTokenService implements TokenService {
  constructor(private readonly app: FastifyInstance) {}

  async sign(payload: AuthTokenPayload): Promise<string> {
    return this.app.jwt.sign(payload);
  }

  async verify(token: string): Promise<AuthTokenPayload> {
    return this.app.jwt.verify<AuthTokenPayload>(token);
  }
}
