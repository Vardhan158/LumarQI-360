import {beforeAll,describe,it,expect} from 'vitest';
import request from 'supertest';
let app: typeof import('../src/app.js').app;
beforeAll(async()=>{Object.assign(process.env,{MONGO_URI:'mongodb://localhost/test',WEB_ORIGIN:'http://localhost:5173',OIDC_ISSUER:'https://example.invalid',OIDC_AUDIENCE:'construction',OIDC_JWKS_URI:'https://example.invalid/jwks'});app=(await import('../src/app.js')).app;});
describe('baseline',()=>{it('liveness',async()=>{expect((await request(app).get('/health/live')).status).toBe(200);});it('denies anonymous module access',async()=>{expect((await request(app).get('/api/v1/modules')).status).toBe(401);});it('not ready without database',async()=>{expect((await request(app).get('/health/ready')).status).toBe(503);});});
