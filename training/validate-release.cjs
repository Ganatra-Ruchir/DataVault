'use strict';
const v1=require('../semantic-model.js'),v2=require('../semantic-model-v2.js'),c=require('../semantic-consensus.js'),holdout=require('./actual-csv-holdout.json');const report=c.evaluateActual(v1,v2,holdout);console.log(JSON.stringify(report,null,2));if(!report.releaseGate.passed){console.error('RELEASE BLOCKED: benchmark criteria not met');process.exitCode=1;}
