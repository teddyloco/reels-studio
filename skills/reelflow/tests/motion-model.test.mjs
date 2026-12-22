import test from 'node:test';
import assert from 'node:assert/strict';

import {
  splitFrames,
  buildMotionPlan,
  validateMotionPlan
} from '../motion/motion-model.js';

test('splitFrames splits 12.6s into 2 equal segments [0, 6.3] and [6.3, 12.6]', () => {
  const segs = splitFrames(12.6, 2);
  assert.equal(segs.length, 2);
  assert.deepEqual(segs[0], { index: 0, start: 0, end: 6.3, duration: 6.3 });
  assert.deepEqual(segs[1], { index: 1, start: 6.3, end: 12.6, duration: 6.3 });
});

test('splitFrames splits 10s into 3 contiguous segments summing exactly to 10s', () => {
  const segs = splitFrames(10, 3);
  assert.equal(segs.length, 3);
  assert.equal(segs[0].start, 0);
  assert.equal(segs[1].start, segs[0].end);
  assert.equal(segs[2].start, segs[1].end);
  assert.equal(segs[2].end, 10);

  const sum = Math.round(segs.reduce((acc, s) => acc + s.duration, 0) * 1000) / 1000;
  assert.equal(sum, 10);
});

test('splitFrames rejects out-of-range frames or non-positive duration', () => {
  assert.throws(() => splitFrames(0, 2), RangeError);
  assert.throws(() => splitFrames(-5, 2), RangeError);
  assert.throws(() => splitFrames(10, 0), RangeError);
  assert.throws(() => splitFrames(10, 9), RangeError);
  assert.throws(() => splitFrames(10, 2.5), RangeError);
});

test('buildMotionPlan produces normalized valid plan with 4 timeline tracks', () => {
  const plan = buildMotionPlan({
    duration: 12.6,
    ratio: '9:16',
    resolution: '720p',
    sourceUrl: 'local://demo.mp4',
    speechAgent: 'Gemini',
    syncDialogue: true,
    showSubtitles: true,
    translateDialogue: true,
    autoDownload: false,
    frames: 2
  });

  const check = validateMotionPlan(plan);
  assert.equal(check.ok, true);
  assert.equal(plan.segments.length, 2);
  assert.deepEqual(plan.tracks.map((tr) => tr.id), ['SOURCE', 'AUDIO', 'SUB', 'FLOW']);
  assert.equal(plan.speechAgent, 'Gemini');
});

test('validateMotionPlan detects invalid ratio, resolution, speechAgent, and broken segments', () => {
  const bad = buildMotionPlan({
    duration: 12,
    ratio: '21:9',
    resolution: '4k',
    speechAgent: 'OtherBot',
    frames: 2
  });
  bad.segments[1].start = 8;

  const check = validateMotionPlan(bad);
  assert.equal(check.ok, false);
  assert.ok(check.errors.some((e) => e.includes('ratio')));
  assert.ok(check.errors.some((e) => e.includes('resolution')));
  assert.ok(check.errors.some((e) => e.includes('speech agent')));
  assert.ok(check.errors.some((e) => e.includes('connect')));
});
