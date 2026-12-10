// Opt-in integration check. Run with Flask and Spring Boot running and matching env vars.
import assert from 'node:assert/strict';
import {generate,analytics} from '../src/services/ai.js';
import {config} from '../src/config/env.js';
assert.ok(config.nlp&&config.analytics&&config.internalToken,'Set NLP_URL, ANALYTICS_URL, INTERNAL_SERVICE_TOKEN.');
config.aiMode='demo';
const answer=await generate([{role:'user',content:'Integration check'}],{botName:'Aura',language:'Hindi',scope:'integration-test'},'creative');
assert.equal(answer.nlp,'Flask');assert.equal(answer.provider,'demo');
const metrics=await analytics([{category:'creative',messages:[{role:'assistant',latencyMs:150,feedback:1,cached:false}]}],[{id:'test'}]);
assert.equal(metrics.engine,'Spring Boot');assert.equal(metrics.responses,1);assert.equal(metrics.avgLatencyMs,150);assert.equal(metrics.positiveRate,100);
console.log('Express → Flask prompt preparation and Express → Spring Boot metrics: passed.');
