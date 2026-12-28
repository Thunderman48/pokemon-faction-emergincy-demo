// Every design of the interface has its name in both languages, its own files, and is on the list.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gameEn as GAME_EN } from '../src/i18n/gameEn';
import { gameKo as GAME_KO } from '../src/i18n/gameKo';

const dir = 'src/ui/designs', index = readFileSync(`${dir}/index.ts`, 'utf8');
const listed = /DESIGNS: Design\[\] = \[([^\]]+)\]/.exec(index)![1].split(',').map((s) => s.trim()).filter(Boolean);
describe('interface designs', () => {
  it('are all named, in both languages', () => {
    expect(Object.keys(GAME_EN.designs.names).sort()).toEqual([...listed].sort());
    expect(Object.keys(GAME_KO.designs.names).sort()).toEqual([...listed].sort());
  });
  it('each have their paint, their sheet and their own id', () => {
    for (const id of listed) { expect(existsSync(`${dir}/${id}.css`), id).toBe(true); expect(readFileSync(`${dir}/${id}.ts`, 'utf8')).toContain(`id: '${id}'`); expect(readFileSync(`${dir}/${id}.css`, 'utf8')).toContain(`data-design='${id}'`); }
    expect(readdirSync(dir).filter((f) => f.endsWith('.css') && f !== 'base.css').length).toBe(listed.length);
  });
});
