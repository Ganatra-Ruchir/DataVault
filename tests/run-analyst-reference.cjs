'use strict';
const {benchmark}=require('./analyst-reference.cjs');const result=benchmark(require('../nexus-engine.js'),require('../reasoning-engine.js'));console.log(JSON.stringify(result,null,2));if(result.passed!==result.total)process.exitCode=1;
