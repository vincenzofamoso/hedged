import test from 'node:test';import assert from 'node:assert/strict';import {fundingSlots} from '../src/funding-view.mjs';
const H=3600000;
test('funding view preserves missing hours instead of drawing zero-rate evidence',()=>{const slots=fundingSlots([{time:10*H+12,fundingRate:.001},{time:12*H+10,fundingRate:-.002}],3);assert.deepEqual(slots.map(s=>s.rate),[.001,null,-.002]);assert.equal(slots[1].time,11*H);});
test('funding window sorts and deduplicates observations, excludes invalid rates',()=>{const slots=fundingSlots([{time:12*H+4,fundingRate:.001},{time:11*H,fundingRate:.002},{time:12*H+10,fundingRate:.003},{time:13*H,fundingRate:null}],2);assert.deepEqual(slots.map(s=>s.rate),[.002,.003]);assert.deepEqual(fundingSlots([],168),[]);});
