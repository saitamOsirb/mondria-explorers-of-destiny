import test from "node:test";
import assert from "node:assert/strict";
import {reconcileQuiz} from "./reconcile-awakening-quiz.mjs";
test("remote narrative wins while native sleep metadata survives unrelated update",()=>{
 const base={questions:[1],storyNativeSprites:{38:{1:{width:32}}}};
 const local={questions:[2],storyNativeSprites:{38:{1:{width:32},255:{width:64}},39:{255:{width:64}}}};
 const remote={questions:[3],storyNativeSprites:{38:{1:{width:40}}}};
 assert.deepEqual(reconcileQuiz(base,local,remote),{questions:[3],storyNativeSprites:{38:{1:{width:40},255:{width:64}},39:{255:{width:64}}}});
});
test("conflicting atlas metadata remains upstream",()=>{
 assert.deepEqual(reconcileQuiz({wakeSprites:{4:{width:32}}},{wakeSprites:{4:{width:40}}},{wakeSprites:{4:{width:48}}}),{wakeSprites:{4:{width:48}}});
});
