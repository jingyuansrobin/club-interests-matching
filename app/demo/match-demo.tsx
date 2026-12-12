"use client";

import { useState } from "react";
import { scoreCandidate, type V2Profile } from "../../supabase/functions/match-v2/engine";
import "./demo.css";

const modes = { building: "建筑造景", tech: "科技整合包", adventure: "冒险探索" };
const slots = { fri_evening: "周五晚上", sat_afternoon: "周六下午", sun_evening: "周日晚上" };
const pace = ["慢慢逛", "随队推进", "冲进度"];
type Mode = keyof typeof modes;
type Slot = keyof typeof slots;
const pool: [string, Mode, Slot, number, string][] = [
  ["云杉", "building", "fri_evening", 0, "在河边造一座木桥，留一块地给花房。"],
  ["青金石", "tech", "sat_afternoon", 2, "把矿石处理接进仓储，争取今晚通电。"],
  ["远帆", "adventure", "sun_evening", 1, "带上地图和床，沿着海岸找新地形。"],
  ["石英", "building", "sat_afternoon", 1, "缺个搭档，一起把车站的屋顶搭起来。"],
  ["漏斗", "tech", "sun_evening", 0, "边看教程边试机器，卡住了就一起拆。"],
  ["火把", "adventure", "fri_evening", 2, "食物和装备都齐了，开一趟地牢团。"],
];

function profile(name: string, mode: Mode, slot: Slot, speed: number): V2Profile {
  return {
    user_id: name, profile_version: 2, current_intents: [mode],
    intent_updated_at: new Date().toISOString(),
    interest_scores: Object.fromEntries(Object.keys(modes).map(key => [key, key === mode ? 4 : 1])),
    availability_grid: { [slot]: 2 }, availability_randomness: 0,
    playstyle_preferences: { paceIntensity: { ideal: speed * 2, tolerance: 1 } },
    role_preferences: {}, boundary_preferences: {}, learning_preferences: {},
  };
}

export default function MatchDemo() {
  const [mode, setMode] = useState<Mode>("building");
  const [slot, setSlot] = useState<Slot>("fri_evening");
  const [speed, setSpeed] = useState(0);
  const own = profile("demo", mode, slot, speed);
  const picks = pool.flatMap(([name, game, time, rhythm, plan]) => {
    const result = scoreCandidate(own, profile(name, game, time, rhythm), { availability: null }, true);
    return result ? [{ name, game, time, rhythm, plan, ...result }] : [];
  }).sort((a, b) => b.ranking - a.ranking).slice(0, 3);
  const live = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  return <main className="demoClub">
    <div className="demoInner">
      <header><strong>◆　方块搭子</strong>{live ? <a href="/">返回社团匹配 →</a> : <span>本地体验 · 虚构玩家</span>}</header>
      <h1>这周，和谁一起玩？</h1>
      <p>选好玩法、空闲时间和节奏，看看 6 位虚构玩家中谁更合拍。无需登录，选择不会保存。</p>
      <div className="demoColumns">
        <div className="demoPanel">
          <fieldset><legend>01　最近想玩什么？</legend>
            {(Object.keys(modes) as Mode[]).map(k => <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{modes[k]}</button>)}
          </fieldset>
          <fieldset><legend>02　什么时候有空？</legend>
            {(Object.keys(slots) as Slot[]).map(k => <button key={k} aria-pressed={slot === k} onClick={() => setSlot(k)}>{slots[k]}</button>)}
          </fieldset>
          <fieldset><legend>03　按什么节奏玩？</legend>
            {pace.map((v, i) => <button key={v} aria-pressed={speed === i} onClick={() => setSpeed(i)}>{v}</button>)}
          </fieldset>
          <small>示例与正式版共用评分规则。这里每人只选一个时段，分数代表偏好匹配度，约局前也要核对时间。</small>
        </div>
        <section aria-label="推荐搭子" aria-live="polite" aria-atomic="true">
          {picks.map((p, i) => <article className="demoPanel" key={p.name}>
            <div><strong>0{i+1}　{p.name}</strong><b>匹配度 {p.compatibility}%</b></div>
            <p>{p.plan}</p>
            <small>{modes[p.game]}　·　{slots[p.time]}　·　{pace[p.rhythm]}</small>
            <div className="demoReasons">
              <span>{slot === p.time ? "时间重合" : "需另约时间"}</span>
              {mode === p.game && <span>想玩同一类</span>}
              {speed === p.rhythm && <span>节奏相同</span>}
            </div>
          </article>)}
        </section>
      </div>
    </div>
  </main>;
}
