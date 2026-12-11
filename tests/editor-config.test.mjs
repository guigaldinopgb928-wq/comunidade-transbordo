import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultEditorConfig, mergeEditorConfig } from '../app/editor-config.ts';

test('hero includes compartilhar by default and migrates the incomplete saved headline', () => {
  const expected = 'Um espaço para se reencontrar, compartilhar e transbordar.';
  assert.equal(defaultEditorConfig.hero.titleLines.join(' '), expected);
  for (const titleLines of [
    ['Um espaço para se', 'reencontrar e', 'transbordar.'],
    ['Um espaço para se reencontrar e transbordar.'],
  ]) {
    const config = mergeEditorConfig({ hero: { titleLines } });
    assert.equal(config.hero.titleLines.join(' '), expected);
    assert.deepEqual(mergeEditorConfig(config), config);
  }
});

test('headline migration preserves custom editor copy', () => {
  const titleLines = ['Um espaço feito por você.', 'Sua história importa.'];
  assert.deepEqual(mergeEditorConfig({ hero: { titleLines } }).hero.titleLines, titleLines);
});

test('official palette and community contact migrate from the previous release', () => {
  const config = mergeEditorConfig({
    theme: { primaryPink: '#EF1798', deepPink: '#A3005E', gold: '#C9A35A', background: '#D00078', ink: '#FFFFFF' },
    event: { whatsappUrl: 'https://wa.me/5515996175799?text=Ola' },
    images: { communityA: '/transbordo/primeiro-encontro-transbordo.jpeg' },
  });
  assert.deepEqual(config.theme, defaultEditorConfig.theme);
  assert.equal(config.event.whatsappUrl, 'https://wa.me/5515997362947');
  assert.equal(config.event.groupUrl, 'https://chat.whatsapp.com/J2aVC1luR381ARWDt9cSfa');
  assert.equal(config.images.communityA, '/transbordo/comunidade-grupo-atualizado.jpeg');
});

test('migration preserves custom editor values and existing timeline image IDs', () => {
  const theme = { ...defaultEditorConfig.theme, background: '#EC1897' };
  const config = mergeEditorConfig({
    theme,
    event: { whatsappUrl: 'https://wa.me/5511987654321' },
    images: { communityA: '/transbordo/custom.jpeg' },
    extraImages: { 'timeline.1.image': '/transbordo/custom-august.jpeg' },
    content: { 'lidiane.bio.0': 'Texto personalizado' },
  });
  assert.deepEqual(config.theme, theme);
  assert.equal(config.event.whatsappUrl, 'https://wa.me/5511987654321');
  assert.equal(config.images.communityA, '/transbordo/custom.jpeg');
  assert.equal(config.extraImages['timeline.1.image'], '/transbordo/custom-august.jpeg');
  assert.equal(config.content['lidiane.bio.0'], 'Texto personalizado');
});

test('only the explicitly replaced June and food photos migrate', () => {
  const config = mergeEditorConfig({ extraImages: {
    'timeline.0.image': '/transbordo/comunidade-grupo-atualizado.jpeg',
    'timeline.july.image': '/transbordo/momento-julho-atualizado.jpeg',
    'impact.image': '/transbordo/registro-mesa-afeto.jpg',
  } });
  assert.equal(config.extraImages['timeline.0.image'], '/transbordo/primeiro-encontro-transbordo.jpeg');
  assert.equal(config.extraImages['impact.image'], '/transbordo/inside-rancho-polparia.jpeg');
  assert.equal(config.extraImages['timeline.july.image'], '/transbordo/momento-julho-atualizado.jpeg');
  const custom = mergeEditorConfig({ extraImages: { 'impact.image': '/transbordo/custom.jpeg', 'timeline.0.image': '/transbordo/custom.jpeg' } });
  assert.equal(custom.extraImages['impact.image'], '/transbordo/custom.jpeg');
  assert.equal(custom.extraImages['timeline.0.image'], '/transbordo/custom.jpeg');
});
