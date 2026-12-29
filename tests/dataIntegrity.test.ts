import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { MODULES_DATA } from '../src/data/modulesData';
import { QUESTIONS_BANK } from '../src/data/questionsBank';
import { DICTIONARY_ENTRIES } from '../src/data/signsAndGlossary';

function extractSwitchCases(relPath: string): Set<string> {
  const abs = path.resolve(process.cwd(), relPath);
  const content = fs.readFileSync(abs, 'utf8');
  const matches = content.matchAll(/case '([^']+)':/g);
  return new Set(Array.from(matches, (m) => m[1]));
}

function extractHotspotIds(): Set<string> {
  const abs = path.resolve(process.cwd(), 'src/components/visuals/CarTechnicalSVG.tsx');
  const content = fs.readFileSync(abs, 'utf8');
  const matches = content.matchAll(/id:\s*'([^']+)'/g);
  return new Set(Array.from(matches, (m) => m[1]));
}

test('QUESTIONS_BANK has 296 unique questions evenly distributed across modules 1..8 with balanced Ja/Nej', () => {
  assert.equal(QUESTIONS_BANK.length, 296);
  const qIds = new Set<string>();
  const sqIds = new Set<string>();
  const counts = new Map<number, number>();
  let trueCount = 0;
  let falseCount = 0;

  for (const q of QUESTIONS_BANK) {
    assert.ok(!qIds.has(q.id), `Duplicate question id: ${q.id}`);
    qIds.add(q.id);
    assert.ok(q.moduleId >= 1 && q.moduleId <= 8, `Invalid moduleId for ${q.id}`);
    counts.set(q.moduleId, (counts.get(q.moduleId) ?? 0) + 1);
    assert.ok(q.situationDa.trim().length > 0);
    assert.ok(q.situationRu.trim().length > 0);
    assert.ok(q.lawReference.trim().length > 0);
    assert.ok(q.subQuestions.length >= 3 && q.subQuestions.length <= 4);
    assert.ok(
      q.subQuestions.some((sq) => sq.correctAnswer),
      `Question ${q.id} has 0 true subQuestions (invalid for dtp.fstyr.dk checkbox grading)`
    );

    for (const sq of q.subQuestions) {
      assert.ok(!sqIds.has(sq.id), `Duplicate subQuestion id: ${sq.id}`);
      sqIds.add(sq.id);
      if (sq.correctAnswer) trueCount += 1;
      else falseCount += 1;
      assert.ok(sq.da.trim().length > 0 && sq.ru.trim().length > 0);
      assert.ok(sq.explanationDa.trim().length > 0 && sq.explanationRu.trim().length > 0);
      assert.ok(
        !/^(Hvad|Hvor|Hvordan|Hvilken|Hvilket|Hvilke|Hvem|Hvornår|Hvorfor)\s/.test(sq.da),
        `Open-ended non-Ja/Nej Danish question in ${sq.id}: ${sq.da}`
      );
      assert.ok(
        !sq.da.includes('?.') && !sq.ru.includes('?.') && !sq.da.includes('..') && !sq.ru.includes('..'),
        `Malformed punctuation in ${sq.id}`
      );
      assert.equal(
        sq.da.trim().endsWith('?'),
        sq.ru.trim().endsWith('?'),
        `DA/RU statement-vs-question mismatch in ${sq.id}`
      );
    }
  }

  const totalSubQuestions = trueCount + falseCount;
  const declarativeDaCount = QUESTIONS_BANK.flatMap((q) => q.subQuestions).filter((sq) =>
    sq.da.trim().endsWith('.')
  ).length;
  assert.equal(
    declarativeDaCount,
    totalSubQuestions,
    `Expected 100% declarative Teoriprøven statements, got ${declarativeDaCount}/${totalSubQuestions}`
  );

  for (let m = 1; m <= 8; m += 1) {
    assert.equal(counts.get(m), 37, `Expected 37 questions in module ${m}`);
  }

  const trueRatio = trueCount / (trueCount + falseCount);
  assert.ok(
    trueRatio >= 0.45 && trueRatio <= 0.56,
    `Expected balanced Ja/Nej ratio (45-56%), got ${(trueRatio * 100).toFixed(1)}%`
  );
});

test('all visuals (POV presets, traffic scenes, signs, hotspots) referenced in data exist in SVG renderers', () => {
  const povPresets = extractSwitchCases('src/components/visuals/DriverPOVSceneSVG.tsx');
  const trafficScenes = extractSwitchCases('src/components/visuals/TrafficSceneSVG.tsx');
  const signCodes = extractSwitchCases('src/components/visuals/DanishRoadSignSVG.tsx');
  const hotspots = extractHotspotIds();
  const allScenes = new Set([...povPresets, ...trafficScenes]);

  for (const q of QUESTIONS_BANK) {
    if (q.visual.type === 'scene') {
      assert.ok(allScenes.has(q.visual.presetId), `Missing scene ${q.visual.presetId} for ${q.id}`);
    }
    if (q.visual.signCode) {
      assert.ok(signCodes.has(q.visual.signCode), `Missing sign ${q.visual.signCode} for ${q.id}`);
    }
    if (q.visual.technicalHotspot) {
      assert.ok(
        hotspots.has(q.visual.technicalHotspot),
        `Missing hotspot ${q.visual.technicalHotspot} for ${q.id}`
      );
    }
  }

  assert.equal(MODULES_DATA.length, 8);
  for (const mod of MODULES_DATA) {
    assert.ok(
      mod.teacherIntroDa && mod.teacherIntroDa.trim().length >= 20,
      `Missing teacherIntroDa in module ${mod.id}`
    );
    assert.ok(
      mod.teacherIntroRu && mod.teacherIntroRu.trim().length >= 20,
      `Missing teacherIntroRu in module ${mod.id}`
    );
    assert.ok(
      mod.teacherIntroDa.length / mod.teacherIntroRu.length >= 0.7,
      `teacherIntroDa too short relative to RU in module ${mod.id}`
    );
    assert.ok(
      mod.prereqTerms && mod.prereqTerms.length >= 3,
      `Expected at least 3 prereqTerms in module ${mod.id}`
    );
    assert.ok(mod.cheatSheet.length >= 5, `Expected at least 5 lecture rules in module ${mod.id}`);
    assert.ok(
      mod.algorithms && mod.algorithms.length >= 3,
      `Expected at least 3 algorithm steps in module ${mod.id}`
    );
    for (const rule of mod.cheatSheet) {
      assert.ok(rule.visual, `Missing visual in module ${mod.id} rule: ${rule.titleRu}`);
      if (rule.visual.kind === 'pov') {
        assert.ok(povPresets.has(rule.visual.presetId), `Missing POV preset ${rule.visual.presetId}`);
      } else if (rule.visual.kind === 'scene') {
        assert.ok(allScenes.has(rule.visual.presetId), `Missing scene ${rule.visual.presetId}`);
      } else if (rule.visual.kind === 'sign' && rule.visual.signCode) {
        assert.ok(signCodes.has(rule.visual.signCode), `Missing sign ${rule.visual.signCode}`);
      } else if (rule.visual.kind === 'technical' && rule.visual.technicalHotspot) {
        assert.ok(
          hotspots.has(rule.visual.technicalHotspot),
          `Missing hotspot ${rule.visual.technicalHotspot}`
        );
      }
      assert.ok((rule.pointsRu?.length ?? 0) > 0, `Missing pointsRu in ${mod.id}: ${rule.titleRu}`);
      assert.ok((rule.pointsDa?.length ?? 0) > 0, `Missing pointsDa in ${mod.id}: ${rule.titleRu}`);
      assert.equal(
        rule.pointsDa?.length,
        rule.pointsRu?.length,
        `1-to-1 DA/RU bullet count mismatch in M${mod.id}: ${rule.titleRu}`
      );
      const daChars = (rule.pointsDa ?? []).join(' ').length;
      const ruChars = (rule.pointsRu ?? []).join(' ').length;
      assert.ok(
        daChars / Math.max(1, ruChars) >= 0.7,
        `DA points too short vs RU (${daChars}/${ruChars}) in M${mod.id}: ${rule.titleRu}`
      );
      assert.ok(
        rule.bodyDa.length / Math.max(1, rule.bodyRu.length) >= 0.7,
        `DA body too short vs RU in M${mod.id}: ${rule.titleRu}`
      );
      assert.ok(
        (rule.whyRu?.trim().length ?? 0) >= 20 && (rule.whyDa?.trim().length ?? 0) >= 20,
        `Missing beginner whyRu/whyDa lead-in in M${mod.id}: ${rule.titleRu}`
      );
      assert.ok(
        (rule.whyDa?.length ?? 0) / Math.max(1, rule.whyRu?.length ?? 1) >= 0.7,
        `whyDa too short vs whyRu in M${mod.id}: ${rule.titleRu}`
      );
      if (rule.trapRu) {
        assert.ok(
          (rule.trapDa?.length ?? 0) / rule.trapRu.length >= 0.7,
          `DA trap too short vs RU in M${mod.id}: ${rule.titleRu}`
        );
      }
      if (rule.exceptionsRu) {
        assert.ok(
          (rule.exceptionsDa?.length ?? 0) / rule.exceptionsRu.length >= 0.7,
          `DA exceptions too short vs RU in M${mod.id}: ${rule.titleRu}`
        );
      }
      assert.ok(
        !(rule.pointsRu ?? []).some((p) => p.includes('Правое водительское')),
        `Factual left-hand-drive typo found in M${mod.id}: ${rule.titleRu}`
      );
      assert.ok(
        (rule.attentionStepsRu?.length ?? 0) >= 3,
        `Missing practical attentionStepsRu (>=3) in M${mod.id}: ${rule.titleRu}`
      );
      assert.equal(
        rule.attentionStepsDa?.length ?? 0,
        rule.attentionStepsRu?.length ?? 0,
        `attentionSteps DA/RU length mismatch in M${mod.id}: ${rule.titleRu}`
      );
      const attDaChars = (rule.attentionStepsDa ?? []).join(' ').length;
      const attRuChars = (rule.attentionStepsRu ?? []).join(' ').length;
      assert.ok(
        attDaChars / Math.max(1, attRuChars) >= 0.7,
        `attentionSteps DA too short vs RU in M${mod.id}: ${rule.titleRu}`
      );
    }
  }

  const dictIds = new Set<string>();
  const dictPerModule = new Map<number, number>();
  const dictSignCodes = new Set<string>();
  for (const entry of DICTIONARY_ENTRIES) {
    assert.ok(!dictIds.has(entry.id), `Duplicate dictionary id: ${entry.id}`);
    dictIds.add(entry.id);
    assert.ok(entry.moduleId >= 1 && entry.moduleId <= 8);
    assert.ok(
      entry.detailsDa.length / Math.max(1, entry.detailsRu.length) >= 0.7,
      `Dictionary entry detailsDa too short vs detailsRu for ${entry.id}`
    );
    dictPerModule.set(entry.moduleId, (dictPerModule.get(entry.moduleId) ?? 0) + 1);
    if (entry.signCode) {
      dictSignCodes.add(entry.signCode);
      assert.ok(signCodes.has(entry.signCode), `Missing dictionary sign ${entry.signCode}`);
    }
    if (entry.technicalHotspot) {
      assert.ok(
        hotspots.has(entry.technicalHotspot),
        `Missing dictionary hotspot ${entry.technicalHotspot}`
      );
    }
  }

  for (let m = 1; m <= 8; m += 1) {
    assert.ok(
      (dictPerModule.get(m) ?? 0) >= 8,
      `Expected >= 8 dictionary entries in module ${m}, got ${dictPerModule.get(m) ?? 0}`
    );
  }

  // Every SVG road sign and every Driver's POV scene is covered
  const usedSignsInQuestions = new Set(
    QUESTIONS_BANK.map((q) => q.visual.signCode).filter((s): s is string => Boolean(s))
  );
  const usedPovsInQuestions = new Set(
    QUESTIONS_BANK.map((q) => q.visual.presetId).filter((p) => p.startsWith('pov_'))
  );

  for (const sc of signCodes) {
    assert.ok(dictSignCodes.has(sc), `SVG sign ${sc} is missing from dictionary`);
    assert.ok(usedSignsInQuestions.has(sc), `SVG sign ${sc} is never tested in QUESTIONS_BANK`);
  }
  for (const pov of povPresets) {
    assert.ok(usedPovsInQuestions.has(pov), `POV preset ${pov} is never tested in QUESTIONS_BANK`);
  }

  // Every imageSrc in rules and questions must use relative ./images/... (for Vite base './') and exist on disk
  const allImageSrcs: Array<{ ref: string; src: string }> = [
    ...QUESTIONS_BANK.flatMap((q) => (q.visual.imageSrc ? [{ ref: q.id, src: q.visual.imageSrc }] : [])),
    ...MODULES_DATA.flatMap((m) =>
      m.cheatSheet.flatMap((r) =>
        r.visual?.imageSrc ? [{ ref: `m${m.id}:${r.titleRu}`, src: r.visual.imageSrc }] : []
      )
    ),
  ];

  for (const { ref, src } of allImageSrcs) {
    assert.ok(
      src.startsWith('./images/'),
      `imageSrc for ${ref} must start with "./images/" (got "${src}")`
    );
    const diskPath = path.resolve(process.cwd(), 'public', src.slice(2));
    assert.ok(fs.readFileSync(diskPath, 'utf8').length > 0, `Missing image asset ${diskPath} for ${ref}`);
  }
});
