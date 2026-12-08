import test from 'node:test';
import assert from 'node:assert/strict';
import { fullscreenSnapshot, toggleWorkspaceFullscreen, shouldHandleInspectorEscape, fullscreenPortalDestination } from './peridotFullscreen.mjs';

function setup() {
  const doc = { fullscreenEnabled: true, fullscreenElement: null, async exitFullscreen() { this.fullscreenElement = null; } };
  const target = { async requestFullscreen() { doc.fullscreenElement = target; } };
  return { doc, target };
}
test('fullscreen entry and exit follow browser ownership', async () => {
  const { doc, target } = setup();
  assert.deepEqual(fullscreenSnapshot(doc, target), { active: false, available: true });
  await toggleWorkspaceFullscreen(doc, target);
  assert.deepEqual(fullscreenSnapshot(doc, target), { active: true, available: true });
  await toggleWorkspaceFullscreen(doc, target);
  assert.equal(fullscreenSnapshot(doc, target).active, false);
});
test('external Escape updates snapshot without another request', async () => {
  const { doc, target } = setup();
  await toggleWorkspaceFullscreen(doc, target);
  doc.fullscreenElement = null;
  assert.equal(fullscreenSnapshot(doc, target).active, false);
});
test('does not exit another element or request unsupported fullscreen', async () => {
  const { doc, target } = setup();
  const other = {};
  doc.fullscreenElement = other;
  await assert.rejects(toggleWorkspaceFullscreen(doc, target));
  assert.equal(doc.fullscreenElement, other);
  doc.fullscreenElement = null;
  doc.fullscreenEnabled = false;
  await assert.rejects(toggleWorkspaceFullscreen(doc, target));
  assert.equal(fullscreenSnapshot(doc, target).available, false);
});
test('rejected request does not claim fullscreen', async () => {
  const { doc, target } = setup();
  target.requestFullscreen = async () => { throw new Error('Denied'); };
  await assert.rejects(toggleWorkspaceFullscreen(doc, target), /Denied/);
  assert.equal(fullscreenSnapshot(doc, target).active, false);
});

test('Inspector Escape yields to native fullscreen, including the exit transition', () => {
  const event = { key: 'Escape' };
  const doc = { fullscreenElement: {} };
  assert.equal(shouldHandleInspectorEscape(event, doc, true), false);
  doc.fullscreenElement = null;
  assert.equal(shouldHandleInspectorEscape(event, doc, true), false);
  assert.equal(shouldHandleInspectorEscape(event, doc, false), true);
  assert.equal(shouldHandleInspectorEscape({ ...event, defaultPrevented: true }, doc, false), false);
  assert.equal(shouldHandleInspectorEscape({ key: 'Enter' }, doc, false), false);
});
test('fullscreen popover destination follows native ownership', () => {
  const doc = { body: {}, fullscreenElement: null };
  assert.equal(fullscreenPortalDestination(doc), doc.body);
  doc.fullscreenElement = {};
  assert.equal(fullscreenPortalDestination(doc), doc.fullscreenElement);
  doc.fullscreenElement = null;
  assert.equal(fullscreenPortalDestination(doc), doc.body);
});
