import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkVendor } from '../vendor/3d_engine/check_vendor.mjs';
test('the engine copy is exactly what 3D_engine main had', () => assert.deepEqual(checkVendor(new URL('../vendor/3d_engine/', import.meta.url)).problems, []));
