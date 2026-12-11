import {describe,it,expect,vi} from 'vitest';
import express from 'express';
import request from 'supertest';
import {authorize} from '../src/shared/security/access.js';
const id='123e4567-e89b-42d3-a456-426614174000';
const path=`/${id}/${id}`;
function app(grants:string[],subject?:string){const a=express();const permissions=vi.fn(async()=>grants);a.get('/:tenantId/:projectId',(_req,res,next)=>{res.locals.subject=subject;next();},authorize({permissions},'project:read'),(_req,res)=>{res.sendStatus(204);});return {a,permissions};}
describe('scope authorization',()=>{it('denies anonymous',async()=>{expect((await request(app([]).a).get(path)).status).toBe(401);});it('denies missing grant',async()=>{expect((await request(app([],'user').a).get(path)).status).toBe(403);});it('passes explicit grant with exact scope',async()=>{const {a,permissions}=app(['project:read'],'user');expect((await request(a).get(path)).status).toBe(204);expect(permissions).toHaveBeenCalledWith('user',{tenantId:id,projectId:id});});it('rejects invalid scope',async()=>{expect((await request(app([],'user').a).get('/bad/bad')).status).toBe(400);});});
