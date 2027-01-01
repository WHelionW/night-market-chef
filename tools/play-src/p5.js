
    // ---------- 上菜 ----------
    serve(table, dish, onOk, src) {
      const party = table.party;
      if (!party || party.state !== 'wait') { this.say(table.dirty ? '這桌還沒收拾' : '這桌沒有客人', table.x, this.L.tableY - 40); return false; }
      const key = dish.key;
      const k = party.order.findIndex((o, i) => o === key && !party.got[i]);
      if (this.cfg.banquet && k !== party.got.indexOf(false)) {
        this.say('辦桌先上' + D.DISH[party.order[party.got.indexOf(false)]].name, table.x, this.L.tableY - 40);
        return false;
      }
      if (k < 0) {
        const wantSameIng = !dish.beer && party.order.some((o, i) => !party.got[i] && D.DISH[o].ing === dish.ing);
        const wantTap = party.order.some((o, i) => o === 'd_draft' && !party.got[i]);
        const wantBot = party.order.some((o, i) => o === 'beer' && !party.got[i]);
        const served = D.DISH[key];
        const msg = dish.unknown ? '這道菜不在菜單上！' : wantSameIng ? '調味不對！看清楚點菜單'
          : (key === 'beer' && wantTap && !wantBot) ? '這桌點的是生啤酒，請用拉霸倒'
          : (served && served.tap && wantBot && !wantTap) ? '這桌點的是瓶裝啤酒'
          : '這桌沒點這個';
        this.say(msg, table.x, this.L.tableY - 40);
        this.wrongDish(party, table, dish);
        return false;
      }
      const next = this.nextParty(), inOrder = next === party;
      party.got[k] = true;
      const st = this.st, d = D.DISH[key];
      let mult = (this.cfg.priceMul || 1) * (1 - (party.tipCut || 0));
      const tags = [];
      if (!dish.beer) {
        if (dish.q === '完美') { st.perfect++; } else if (dish.q === '半熟') mult *= 0.7; else mult *= 0.75;
        if (dish.station !== 'fryer' && dish.station !== 'cold' && dish.tosses < ((D.ING[dish.ing] || {}).toss || 2) && !dish.fried) mult *= 0.85;
        if (dish.greasy) { mult *= 0.85; tags.push('油膩'); }
        if (dish.fried) st.fried++;
        if (dish.season) st.season++;
      } else {
        st.beer++;
        if (d && !d.tap && this.cfg.cold) { mult *= 1 + this.cfg.cold; tags.push('冰鎮'); }
        if (dish.draft === 'perfect') { mult *= 1 + D.DRAFT.tip; tags.push('生啤'); } else if (dish.draft === 'low') mult *= 0.85;
      }
      if (party.pat / party.patMax > 0.6) mult *= 1.1;
      if (this.mode === 'day' && this.cfg.event && this.cfg.event.tipAdd) mult *= 1 + this.cfg.event.tipAdd;
      // 照點單順序：最早入座、還沒上齊的那一桌是「下一桌」
      if (inOrder && this.mode === 'day') { mult *= 1.1; st.inOrder++; tags.push('照順序'); }
      const wait = st.time - Math.max(party.seatT, party.lastServeT || 0);
      if (D.technique(dish, wait)) st.technique = (st.technique || 0) + 1;
      st.waitSum += st.time - Math.max(party.seatT, party.lastServeT || 0); st.waitN++; party.lastServeT = st.time;
      if (!dish.beer) st.food++;
      // 每上一道菜，這桌耐心回補 35%
      if (this.mode === 'day' && !this.cfg.banquet) party.pat = Math.min(party.patMax, party.pat + party.patMax * 0.35);
      if (st.time - st.lastServe < 8) st.combo++; else st.combo = 1;
      st.lastServe = st.time; st.maxCombo = Math.max(st.maxCombo, st.combo);
      mult *= 1 + 0.08 * Math.min(10, st.combo - 1);
      const dp = this.mode === 'day' ? (d.beer ? D.drinkPrice(key, this.cfg.chilled, this.cfg.mastery) : D.priceOf(key, this.cfg.mastery)) : d.price;   // v6：步驟計價 × 熟練度；飲料常溫 8 折
      const base = Math.round((dp * mult) / 5) * 5;
      const bonus = dish.wokhei ? Math.round((dp * 0.25 * (this.cfg.priceMul || 1)) / 5) * 5 : 0;
      st.served++; st.xp += dish.q === '完美' ? 4 : 3; if (dish.wokhei) st.xp += 1;
      onOk();
      // 菜裝在盤子上飛到桌上，留在桌上給客人吃
      const pw0 = 60, ph0 = 44;
      const topY = this.L.tableTopY != null ? this.L.tableTopY : this.L.tableY - 16;
      const lipY = this.L.tableLipY != null ? this.L.tableLipY : this.L.tableY + 16;
      const surf = Math.max(18, lipY - topY);
      const tx = table.x, ty = topY + surf * 0.55;
      const fly = this.add.container(src.x, src.y - 20).setDepth(24);
      if (dish.beer) { const tex = (d && d.tap) || dish.draft ? 'draft_mug' : (d && d.drink ? dish.key : 'beer_open'); const b = this.add.image(0, -14, tex); b.setScale(Math.min(58, ph0 + 14) / b.height); fly.add(b); }
      else {
        const plated = addPlated(this, 0, 0, d, { w: pw0, h: ph0, img: dish.img });
        fly.add(plated);
      }
      this.tweens.add({ targets: fly, x: tx, y: ty, duration: 260, ease: 'Quad.out' });
      fly.beer = !!(d && d.beer);
      table.food.push(fly);
      this.layoutTableFood(table, fly);
      if (this.mode === 'day') {
        // 錢先記在這桌的帳上，客人吃完會把錢留在桌上（點一下收錢）
        const regB = party.reg ? 1 + D.regularBonus(party.reg.aff) : 1;
        const amt = Math.round(((base + bonus) * regB) / 5) * 5;
        party.bill = (party.bill || 0) + amt;
        this.floatTxt(`+$${base}${dish.q === '完美' ? ' 完美' : ''}${inOrder ? ' 照順序' : ''}${tags.includes('冰鎮') ? ' 冰鎮' : ''}`, table.x, this.L.tableY - 150, '#ffd166', 28);
        if (bonus) this.time.delayedCall(260, () => { this.floatTxt(`鑊氣 +$${bonus}`, table.x, this.L.tableY - 200, '#ff9a1f', 34); this.goldDust.explode(24, table.x, this.L.tableY - 120); });
        if (party.perfectAll !== false && dish.q !== '完美' && !dish.beer) party.perfectAll = false;
        if (!dish.beer) { party.nServed = (party.nServed || 0) + 1; if (dish.q === '完美') party.nPerf = (party.nPerf || 0) + 1; }
        (party.srv = party.srv || []).push({ k: key, q: dish.q, beer: !!dish.beer, wok: !!bonus });   // 結算「客人留言」用
        if (party.chal && party.chal.type === 'fire' && !dish.beer && (d.station || 'wok') === 'wok') { if (bonus) party.chal.ok = true; else if (!party.chal.ok) party.chal.miss = true; }
        if (!dish.beer && dish.q !== '完美') this.mistake(key, 'meh');
        if (bonus) st.tipIn = (st.tipIn || 0) + bonus;
        if (!dish.beer) { const ds = (st.dishStats = st.dishStats || {}); ds[key] = ds[key] || { n: 0, perfect: 0 }; ds[key].n++; if (dish.q === '完美') ds[key].perfect++; }
      } else this.practiceReport(dish);
      if (st.combo >= 2) { this.comboTxt.setText(`連擊 x${st.combo}`).setAlpha(1).setScale(1.4); this.tweens.add({ targets: this.comboTxt, scale: 1, duration: 200, ease: 'Back.out' }); this.tweens.add({ targets: this.comboTxt, alpha: 0, delay: 1300, duration: 400 }); Sfx.combo(st.combo); }
      if (dish.beer) { Sfx.cheers(); this.floatTxt(dish.draft === 'perfect' ? '生啤讚！' : '乾杯！', table.x, this.L.tableY - 190, '#ffd166'); this.foam.explode(12, tx, ty - 20); this.drinkServed(party, table); }
      this.hearts.explode(12, table.x, this.L.seatY - 90);
      this.markHint(dish.beer ? (dish.draft ? 'draftserve' : 'beerserve') : 'serve');
      this.refreshTicket(party);
      if (party.got.every(Boolean)) this.startEating(party);
      this.refreshOrderMarks();
      this.lessonEvent('serve');
      return true;
    }
    // v7.0.24：每個角色吃姿圖上「眼睛到下巴」的範圍（原圖 px：左、右、上、下），用來避免桌上的菜蓋住臉
    faceBoxRows(c) {
      const F = {
        office: [118, 196, 150, 206], auntie: [120, 200, 160, 224], taike: [112, 196, 150, 212], student: [112, 190, 160, 232],
        grandpa: [104, 196, 140, 226], worker: [110, 196, 140, 214], lady: [112, 196, 150, 214], uncle: [110, 200, 146, 214],
        granny: [112, 196, 150, 232], tourist: [110, 196, 146, 214], kid: [112, 200, 156, 228], lizhang: [104, 196, 136, 222],
        coach: [112, 196, 146, 214], engineer: [112, 196, 150, 214], newres: [116, 196, 160, 236], jptour: [112, 196, 150, 220],
        exch: [112, 196, 150, 220],
      };
      return F[c] || [104, 204, 140, 236];
    }
    textureContour(q) {
      const cache = (this._contour728 = this._contour728 || new WeakMap());
      const src = q.texture && q.texture.getSourceImage && q.texture.getSourceImage();
      if (!src || !src.width || !src.height) return null;
      if (cache.has(src)) return cache.get(src);
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const rows = [];
      for (let y = 0; y < c.height; y++) {
        let a = -1, b = -1;
        for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 16) { if (a < 0) a = x; b = x; }
        if (a >= 0) rows.push([y, a, b + 1]);
      }
      cache.set(src, rows);
      return rows;
    }
    foodContour(f) {
      const ck = f.scaleX + ',' + f.scaleY;
      if (f._contour728 && f._contour728Key === ck) return f._contour728;
      const spans = [];
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const walk = (q, root) => {
        if (!root && !q.visible) return;
        if (q.list) { q.list.forEach((ch) => walk(ch, false)); return; }
        if (!q.texture || q.type === 'Graphics') return;
        let rows = null;
        try { rows = this.textureContour(q); } catch (e) { rows = null; }
        if (!rows) return;
        const m = q.getWorldTransformMatrix();
        for (const [y, a, b] of rows) {
          const ax = m.getX(a - q.displayOriginX, y - q.displayOriginY) - f.x;
          const ay = m.getY(a - q.displayOriginX, y - q.displayOriginY) - f.y;
          const bx = m.getX(b - q.displayOriginX, y + 1 - q.displayOriginY) - f.x;
          const by = m.getY(b - q.displayOriginX, y + 1 - q.displayOriginY) - f.y;
          const sp = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
          spans.push(sp);
          x0 = Math.min(x0, sp[0]); x1 = Math.max(x1, sp[1]); y0 = Math.min(y0, sp[2]); y1 = Math.max(y1, sp[3]);
        }
      };
      walk(f, true);
      if (!spans.length) {
        const b = f.getBounds();
        x0 = b.left - f.x; x1 = b.right - f.x; y0 = b.top - f.y; y1 = b.bottom - f.y;
        spans.push([x0, x1, y0, y1]);
      }
      // 合併到 2px 的橫條，保留外輪廓
      const merged = new Map();
      for (const sp of spans) {
        const k0 = Math.floor((sp[2] - y0) / 2), k1 = Math.floor((sp[3] - y0 - 0.001) / 2);
        for (let k = k0; k <= k1; k++) {
          const yy0 = y0 + k * 2, yy1 = Math.min(y1, yy0 + 2);
          const z = merged.get(k);
          if (z) { z[0] = Math.min(z[0], sp[0]); z[1] = Math.max(z[1], sp[1]); }
          else merged.set(k, [sp[0], sp[1], yy0, yy1]);
        }
      }
      const out = { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, spans: [...merged.values()] };
      // 只有載入完成的圖才快取
      f._contour728 = out; f._contour728Key = ck;
      return out;
    }
    layoutTableFood(table, flying) {
      // v7.0.28：菜和飲料維持原尺寸，整樣都放在自己的桌面上，分前後排、交錯排滿整桌。
      // 放不下的才隱藏；有上菜就至少顯示一道菜（只有飲料時顯示一杯）。
      const foods = (table.food || []).filter((f) => f && f.active);
      const L = this.L;
      const topY = L.tableTopY != null ? L.tableTopY : L.tableY - 16;
      const lipY = L.tableLipY != null ? L.tableLipY : L.tableY + 16;
      const tw = L.tableW || 160;
      foods.forEach((f) => {
        if (f.baseSX == null) { f.baseSX = f.scaleX; f.baseSY = f.scaleY; }
        f.setScale(f.baseSX, f.baseSY);
        f.setVisible(true);
      });
      if (!foods.length) return;

      // 實際桌面每一列的左右範圍
      const img = table.img;
      let tableRows = new Map();
      let imgW = tw, imgH = L.tableH || 120, imgLeft = table.x - tw / 2, imgBottom = L.tableBottomY || 425;
      if (img && img.texture) {
        imgW = img.displayWidth; imgH = img.displayHeight;
        imgLeft = img.x - img.originX * imgW; imgBottom = img.y;
        try { (this.textureContour(img) || []).forEach((r) => tableRows.set(r[0], r)); } catch (e) { tableRows = new Map(); }
      }
      const src = img && img.texture && img.texture.getSourceImage();
      const sh = src && src.height || 1, sw = src && src.width || 1;
      const imgTop = imgBottom - imgH;
      const edges = new Map();
      const edgeAt = (y) => {
        const row = Math.floor((y - imgTop) / imgH * sh);
        if (edges.has(row)) return edges.get(row);
        const r = tableRows.get(row);
        let v;
        if (r) v = [imgLeft + r[1] / sw * imgW + 1, imgLeft + r[2] / sw * imgW - 1];
        else if (tableRows.size) v = [table.x + 999, table.x - 999];
        else v = [table.x - tw * 0.34, table.x + tw * 0.34];
        edges.set(row, v);
        return v;
      };

      const faces = [];
      ((table.party && table.party.members) || []).forEach((m) => {
        if (!m || !m.active || !m.texture) return;
        const sc = m.scaleY, H = m.height || 480;
        const fx = (c) => m.x + (c - m.width * m.originX) * m.scaleX;
        const fy = (r) => m.y + (r - H * m.originY) * sc;
        const fb = this.faceBoxRows(m.charId);
        faces.push([fx(fb[0]), fx(fb[1]), fy(fb[2]), fy(fb[3])]);
        if (m.charId === 'kid') faces.push([fx(132), fx(180), fy(194), fy(222)]);
      });

      const items = foods.map((f, i) => {
        const c = this.foodContour(f);
        return { f, i, c, w: c.w, h: c.h };
      });
      const placeCache = new Map();
      const slot = (o, row) => {
        const key = o.i + ':' + row;
        if (placeCache.has(key)) return placeCache.get(key);
        const c = o.c;
        const top = row === 'back' ? topY + 2 : lipY - 1.5 - c.h;
        let lo = -Infinity, hi = Infinity;
        if (top < topY + 0.5 || top + c.h > lipY - 0.5) { placeCache.set(key, null); return null; }
        for (const sp of c.spans) {
          // 桌面越往前越寬，取這一條最上緣
          const yy = top + (sp[2] - c.y0);
          const e = edgeAt(yy);
          lo = Math.max(lo, e[0] - (sp[0] - c.x0));
          hi = Math.min(hi, e[1] - (sp[1] - c.x0));
        }
        const v = lo <= hi ? { o, row, top, lo, hi } : null;
        placeCache.set(key, v);
        return v;
      };

      const pack = (slots, gap) => {
        const ps = [];
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          let x = s.lo;
          if (i > 0) x = Math.max(x, ps[i - 1] + slots[i - 1].o.w + gap);
          if (x > s.hi + 0.001) return null;
          ps.push(x);
        }
        return ps;
      };
      const hitFace = (s, x) => faces.some((q) => x < q[1] && x + s.o.w > q[0] && s.top < q[3] && s.top + s.o.h > q[2]);
      const arrange = (seq, required) => {
        let best = null;
        const patterns = seq.length === 1 ? [1] : [0, 1, 2, 3];
        for (const pat of patterns) {
          let rows = seq.map((o, j) => {
            if (pat < 2) return ((j + pat) % 2 === 0) ? 'back' : 'front';
            if (pat === 2) return o.f.beer ? 'back' : 'front';
            return o.f.beer ? 'front' : 'back';
          });
          const slots = seq.map((o, j) => slot(o, rows[j]));
          if (slots.some((s) => !s)) continue;
          // 先試不重疊，再允許前後排少量交疊
          let gap = null, ps = null;
          for (const g of [3, 0, -4, -8, -12]) {
            ps = pack(slots, g);
            if (ps) { gap = g; break; }
          }
          if (!ps) continue;
          if (slots.length > 1) {
            for (let g = Math.max(gap, 3) + 2; g <= 15 && gap >= 3; g += 2) {
              const trial = pack(slots, g);
              if (!trial) break;
              ps = trial; gap = g;
            }
          }
          // 整組盡量置中
          let shift = Infinity;
          slots.forEach((s, j) => { shift = Math.min(shift, s.hi - ps[j]); });
          const left = ps[0], right = ps[ps.length - 1] + slots[slots.length - 1].o.w;
          let move = Math.max(0, Math.min(shift, table.x - (left + right) / 2));
          let cand = ps.map((x) => x + move);
          if (slots.some((s, j) => hitFace(s, cand[j]))) {
            let found = null;
            for (let k = 0; k <= 20; k++) {
              const tr = ps.map((x) => x + shift * k / 20);
              if (!slots.some((s, j) => hitFace(s, tr[j]))) { found = tr; break; }
            }
            if (found) cand = found;
            else if (!required) continue;
          }
          let overlap = 0;
          const covered = slots.map(() => 0);
          for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) {
            const ox = Math.max(0, Math.min(cand[a] + slots[a].o.w, cand[b] + slots[b].o.w) - Math.max(cand[a], cand[b]));
            const oy = Math.max(0, Math.min(slots[a].top + slots[a].o.h, slots[b].top + slots[b].o.h) - Math.max(slots[a].top, slots[b].top));
            overlap += ox * oy;
            // 後排在後面；同一排時右邊的畫在上面
            const behind = slots[a].row === 'front' && slots[b].row === 'back' ? b : a;
            covered[behind] += ox * oy;
          }
          if (slots.some((s, j) => covered[j] > s.o.w * s.o.h * (s.o.f.beer ? 0.28 : 0.25))) continue;
          const rowTypes = new Set(slots.map((s) => s.row)).size;
          const score = overlap * 3 + (slots.length > 1 && rowTypes < 2 ? 120 : 0);
          if (!best || score < best.score) best = { slots, ps: cand, score, overlap };
        }
        return best;
      };

      const dishes = items.filter((o) => !o.f.beer), drinks = items.filter((o) => o.f.beer);
      const priority = [];
      const addP = (o) => { if (o && !priority.includes(o)) priority.push(o); };
      addP(dishes[0]); addP(drinks[0]);
      items.forEach(addP);

      let chosen = [], plan = null;
      const trySet = (set, required) => {
        // 嘗試數種左右順序，選重疊最少的排列
        const base = set.slice().sort((a, b) => a.i - b.i);
        const orders = [base];
        const pushOrder = (arr) => {
          if (!orders.some((o) => o.length === arr.length && o.every((v, j) => v === arr[j]))) orders.push(arr);
        };
        if (base.length <= 4) {
          const perm = (a, rest) => {
            if (!rest.length) { pushOrder(a); return; }
            rest.forEach((v, j) => perm(a.concat([v]), rest.slice(0, j).concat(rest.slice(j + 1))));
          };
          perm([], base);
        } else {
          for (let j = 1; j < base.length; j++) pushOrder(base.slice(j).concat(base.slice(0, j)));
          pushOrder(base.slice().reverse());
          const ds = base.filter((o) => !o.f.beer), dr = base.filter((o) => o.f.beer);
          pushOrder(dr.concat(ds)); pushOrder(ds.concat(dr));
          if (dr.length) {
            const mid = Math.floor(ds.length / 2);
            pushOrder(ds.slice(0, mid).concat(dr, ds.slice(mid)));
          }
        }
        let best = null;
        for (const order of orders) {
          const p = arrange(order, required);
          if (p && (!best || p.score < best.score)) best = p;
          if (best && best.score === 0) break;
        }
        return best;
      };

      priority.forEach((o) => {
        if (chosen.length >= 6) return;
        const next = chosen.concat([o]);
        const p = trySet(next, chosen.length === 0);
        if (p) { chosen = next; plan = p; }
      });

      const put = (f, x, y, depth) => {
        f.setDepth(depth);
        this.tweens.killTweensOf(f);
        if (f === flying) this.tweens.add({ targets: f, x, y, duration: 260, ease: 'Quad.out' });
        else { f.x = x; f.y = y; }
      };
      const keep = new Set();
      if (plan) {
        plan.slots.forEach((s, j) => {
          const c = s.o.c, f = s.o.f;
          put(f, plan.ps[j] - c.x0, s.top - c.y0, s.row === 'back' ? 24 : 24.2 + j * 0.01);
          f.foodBase = s.top + c.h;
          f.foodRow = s.row;
          keep.add(f);
        });
      } else {
        // 保底：任何情況下都顯示一樣，優先顯示菜
        const o = priority[0], c = o.c;
        put(o.f, table.x - (c.x0 + c.x1) / 2, Math.max(topY + 1, lipY - 1.5 - c.h) - c.y0, 24);
        o.f.foodBase = lipY - 1.5;
        keep.add(o.f);
      }
      // 重新排列時，前一次仍在飛行的其他菜已由 put 放到最終位置
      foods.forEach((f) => f.setVisible(keep.has(f)));
      table.foodScale = 1;
      table.foodShown = keep.size;
    }
    chargeWaste(amt, scorePts) {
      // 教學／練習不扣；營業日扣錢（不會變成負的）並扣評分
      if (this.mode !== 'day') return;
      amt = Math.max(0, Math.round(amt || 0));
      const pts = (scorePts || D.WASTE.scoreIng) * ((this.cfg.event && this.cfg.event.mistakeMul) || 1);
      const pay = Math.min(amt, Math.max(0, this.st.earned));
      this.st.wasteN = (this.st.wasteN || 0) + 1;
      this.st.wasteScore = (this.st.wasteScore || 0) + pts;
      this.st.waste = (this.st.waste || 0) + pay;
      if (pay) { this.st.earned = Math.max(0, this.st.earned - pay); this.dirtyHud = true; Sfx.bad(); }
      const label = (pay ? `-$${pay} 食材損耗` : '食材損耗') + `  −${pts} 分`;
      const x = W / 2, y = this.L.workTop + 80;
      const t = T(this, x, y, label, 32, '#ff5a4f', { stroke: '#3a1606', strokeThickness: 7 }).setOrigin(0.5).setDepth(220);
      this.tweens.add({ targets: t, y: y - 50, alpha: { from: 1, to: 0 }, duration: 2000, delay: 250, ease: 'Cubic.out', onComplete: () => t.destroy() });
      if (!pay) Sfx.bad && Sfx.bad();
    }
    addMoney(v, x, y, label, color, size) {
      this.st.earned = Math.max(0, this.st.earned + v);
      this.floatTxt(label, x, y, color || (v >= 0 ? '#ffd166' : '#ff5a4f'), size || 30);
      if (v > 0) {
        Sfx.coin();
        const n = Math.min(7, 2 + Math.floor(v / 80));
        for (let i = 0; i < n; i++) {
          const c = this.add.image(x + rnd(-30, 30), y + 40 + rnd(-20, 20), 'coin').setDisplaySize(32, 32).setDepth(210);
          this.tweens.add({ targets: c, x: this.coinTarget.x, y: this.coinTarget.y, duration: 450 + i * 60, ease: 'Cubic.in', onComplete: () => { c.destroy(); if (this.hudMoney) this.tweens.add({ targets: this.hudMoney, scale: { from: 1.25, to: 1 }, duration: 120 }); } });
        }
      } else if (v < 0) Sfx.bad();
      this.dirtyHud = true;
    }
    practiceReport(dish) {
      const stars = dish.q === '完美' ? (dish.wokhei || dish.fried ? 3 : 2) : 1;
      const msg = `${dish.q}${dish.wokhei ? '＋鑊氣' : ''}${dish.greasy ? '（有點油）' : ''}　${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
      this.floatTxt(msg, W / 2, this.L.tableY - 230, '#ffd166', 32);
      this.lastGrade = { q: dish.q, wokhei: !!dish.wokhei, stars };
    }

    // ---------- 客人：排隊 → 入座 → 點餐 → 吃 → 離開 ----------
    setupSchedule() {
      this.schedule = [];
      if (this.mode !== 'day') return;
      const cfg = this.cfg;
      if (cfg.banquet) {
        const {tables,interval} = cfg.banquet;
        this.schedule = Array.from({length:tables}, (_,i) => .4 + i * interval);
        this.arrivalGap = interval;
        this.st.totalParties = tables;
        return;
      }
      const plan = D.arrivalPlan(cfg.day, cfg.rateMul || cfg.loc.rate || 1, this.st.len);
      this.schedule = plan.times;
      this.arrivalGap = plan.gap;
      this.st.totalParties = this.schedule.length;
    }
    // v6：客人比較常點你拿手的菜（熟練度星星越多越常點）；功夫菜少一點
    pickFood(foods) {
      const M = this.cfg.mastery || {}, w = foods.map((k) => (1 + D.MASTERY.orderW * (M[k] || 0)) * (D.DISH[k].kungfu ? 0.7 : 1) * (this.cfg.featured?.includes(k) ? 2 : 1));
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < foods.length; i++) { r -= w[i]; if (r <= 0) return foods[i]; }
      return foods[foods.length - 1];
    }
    tableCap() { return D.TABLES[this.cfg.tableLv || 0].cap; }
    makeParty() {
      const cfg = this.cfg, C = D.curve, day = cfg.day || 1, cap = this.tableCap();
      const invite = !this.st.parties && cfg.invite;
      if (cfg.banquet || invite) {
        const order = (cfg.banquet || invite).menu.slice();
        const chars = invite ? invite.pair.map(id => D.REGULARS.find(g => g.id === id).char) :
          Array.from({length:cap}, (_,i) => D.CHARS[(i + this.st.parties * 2) % D.CHARS.length]);
        const pat = cfg.banquet ? cfg.banquet.limit : 80 * cfg.patMul;
        this.st.parties++;
        if (invite) this.regSeen = invite.pair.slice();
        return {size:chars.length, chars, order, got:order.map(() => false), pat, patMax:pat,
          qPat:C.queuePatience, state:'queue', members:[], t:-1, face:'w', bill:0, story:!!invite};
      }
      let size = cap === 1 ? 1 : clamp(1 + Math.floor(Math.pow(Math.random(), 0.8) * cap), 1, cap);
      const foods = cfg.menu.filter((k) => !D.DISH[k].beer);
      // 常客回訪（具名、記得最愛的菜）
      let reg = null;
      if (this.mode === 'day' && this.st.parties >= 1 && cfg.regulars && cfg.regulars.length) {
        const cand = cfg.regulars.filter((r) => !(this.regSeen || []).includes(r.id));
        const boost = cand.find((r) => r.boost);   // 評論家門檻卡關時，評論家比較常來
        const crit = cfg.event && cfg.event.forceCritic ? cand.find((r) => r.critic) : null;   // v6 評論家突擊
        if (crit && this.st.parties >= 3 && Math.random() < 0.5) reg = crit;
        else if (boost && Math.random() < 0.45) reg = boost;
        else if (cand.length && Math.random() < 0.3) reg = pick(cand);
        if (reg) {
          (this.regSeen = this.regSeen || []).push(reg.id); size = 1;
          // 好感夠高：帶朋友來（一桌坐得下才帶）
          if ((reg.aff || 0) >= D.FRIEND_AFF && cap >= 2 && Math.random() < 0.4) { size = Math.min(cap, 2 + (Math.random() < 0.4 ? 1 : 0)); reg.withFriends = true; } else reg.withFriends = false;
        }
      }
      const ev0 = this.mode === 'day' ? cfg.event : null;
      const big = !!(ev0 && ev0.bigGroups && !reg && (this.st.bigN || 0) < ev0.bigGroups && this.st.parties >= 3 && Math.random() < 0.35 && cap >= 2);
      if (big) { this.st.bigN = (this.st.bigN || 0) + 1; size = cap; }
      const used = [];
      const grp = !reg && size >= 2 && Math.random() < 0.45 ? pick(D.GROUPS.filter((g) => g.chars.length <= size)) : null;
      if (grp) used.push(...grp.chars.slice(0, size));
      const chars = grp ? grp.chars.slice(0, size).concat(Array.from({ length: size - grp.chars.length }, () => { const pool = D.CHARS.filter((x) => !used.includes(x)); const c = pick(pool.length ? pool : D.CHARS); used.push(c); return c; })) : Array.from({ length: size }, (_, i) => {
        if (i === 0 && reg) { used.push(reg.char); return reg.char; }
        if (reg && reg.friends) { const fp = reg.friends.filter((x) => !used.includes(x)); if (fp.length) { const c = pick(fp); used.push(c); return c; } }
        const pool = D.CHARS.filter((x) => !used.includes(x));
        const c = pick(pool.length ? pool : D.CHARS); used.push(c); return c;
      });
      const info = chars.map((c) => D.CHAR_INFO[c] || {});
      const adults = info.filter((x) => !x.minor);
      const beerW = adults.length ? adults.reduce((a, x) => a + (x.beer || 1), 0) / adults.length : 0;
      let items = 1;
      if (Math.random() < C.multiChance(day)) items = 1 + Math.ceil(Math.random() * (C.itemsMax(day) - 1));
      items = Math.min(5, items + Math.floor((size - 1) / 2));
      const ev = this.mode === 'day' ? cfg.event : null;
      if (ev && ev.itemsAdd) items = Math.min(6, items + ev.itemsAdd);
      // 廟會：中段來 2 團坐滿的大桌客
      if (big) items = Math.min(6, items + 2);
      const favs = [].concat(...info.map((x) => x.fav || [])).filter((k) => foods.includes(k));
      const order = [];
      let beers = 0;
      for (let i = 0; i < items; i++) {
        // 未成年不點酒：啤酒數量最多＝成年人數
        const drinks = (cfg.drinks || []).filter((k) => !D.DISH[k].alcohol || !info.some((x) => x.minor));
        if (drinks.length && Math.random() < (info.some((x) => x.minor) ? 0.3 : 0.14)) { order.push(pick(drinks)); continue; }
        const canBot = cfg.menu.includes('beer'), canTap = cfg.draftTap && cfg.menu.includes('d_draft');
        if ((canBot || canTap) && beers < Math.min(adults.length, Math.ceil(size / 2)) && Math.random() < C.beerChance(day) * beerW) {
          order.push(canTap && (!canBot || Math.random() < 0.45) ? 'd_draft' : 'beer');
          beers++;
        }
        else {
          let k = favs.length && Math.random() < 0.35 ? pick(favs) : this.pickFood(foods);
          if (order.includes(k) && foods.length > 2) k = this.pickFood(foods);
          order.push(k);
        }
      }
      let chal = null;
      if (reg) {
        const fav = [reg.fav].concat(reg.favs || []).find((k) => foods.includes(k));
        if (fav) { const fi = order.findIndex((o) => !(D.DISH[o] && D.DISH[o].beer)); if (fi >= 0) order[fi] = fav; else order.unshift(fav); }
        chal = this.pickChallenge(reg, order, foods, day);
      }
      if (this.st.parties === 0 && day === 1) order[0] = foods[0];
      // 熱炒配小菜：有主菜時約四成機會再點一道涼拌（便宜、快、補空檔）
      const colds = foods.filter((k) => D.DISH[k] && D.DISH[k].station === 'cold');
      const hasMain = order.some((k) => { const d = D.DISH[k]; return d && !d.beer && !d.drink && d.station !== 'cold'; });
      if (colds.length && hasMain && order.length < 6 && Math.random() < 0.42) {
        const extra = this.pickFood(colds.filter((k) => !order.includes(k)).concat(colds));
        if (extra && !order.includes(extra)) order.push(extra);
      }
      order.sort((a, b) => !!(D.DISH[a] && D.DISH[a].beer) - !!(D.DISH[b] && D.DISH[b].beer));
      const patW = info.reduce((a, x) => a + (x.pat || 1), 0) / info.length;
      let pat = C.patience(day, order.length) * (cfg.patMul || 1) * patW * rnd(0.94, 1.06);
      if (day === 1 && this.st.parties < 2) pat *= 1.3;
      this.st.parties++;
      if (chal && chal.type === 'combo') pat *= 1.15;
      return { size, chars, order, got: order.map(() => false), pat, patMax: pat, qPat: D.curve.queuePatience, state: 'queue', members: [], t: -1, face: 'w', reg, bill: 0, chal };
    }
    // 常客特別點單挑戰：依常客個性挑一種；天數越多、店面越大越難
    pickChallenge(reg, order, foods, day) {
      const RC = D.REG_CHALLENGE, loc = this.cfg.locIdx || 0;
      if ((reg.aff || 0) < RC.minAff || day < 5 || Math.random() > RC.chance || !(reg.ch || []).length) return null;
      const opts = reg.ch.slice().sort(() => Math.random() - 0.5);
      for (const type of opts) {
        if (type === 'fast') return { type, limit: RC.fast.limit(day, loc), label: `${RC.fast.limit(day, loc)}秒內上菜` };
        if (type === 'fire') {
          const wk = order.findIndex((k) => D.DISH[k] && !D.DISH[k].beer && (D.DISH[k].station || 'wok') === 'wok');
          const alt = foods.filter((k) => (D.DISH[k].station || 'wok') === 'wok');
          if (wk < 0 && !alt.length) continue;
          if (wk < 0) order.unshift(pick(alt));
          return { type, label: '要大火！' };
        }
        if (type === 'nobasil') {
          // 找一道「有九層塔版本」的菜，點沒有九層塔的那一道
          const plain = foods.filter((k) => { const d = D.DISH[k]; return !d.beer && d.season !== 'basil' && foods.some((b) => D.DISH[b].season === 'basil' && D.DISH[b].ing === d.ing && (D.DISH[b].station || 'wok') === (d.station || 'wok')); });
          if (!plain.length) continue;
          const k = pick(plain), fi = order.findIndex((o) => !D.DISH[o].beer);
          if (fi >= 0) order[fi] = k; else order.unshift(k);
          return { type, key: k, label: '不要九層塔' };
        }
        if (type === 'combo') {
          const n = RC.combo.n(day), pool = foods.filter((k) => !order.includes(k));
          let food = order.filter((k) => !D.DISH[k].beer);
          while (food.length < n && pool.length) { const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; order.push(k); food.push(k); }
          if (food.length < n) continue;
          return { type, n, label: `${n}道一起上` };
        }
      }
      return null;
    }
    // ---------- 客人立繪：全身、走路有步伐彈跳、坐在板凳上 ----------
    standH() { return Math.round(this.L.seatH * 1.1); }
    // 可見身高：以走姿（或已正規化的 CHAR_BODY_H）為準，坐／吃用同一個倍率；未成年約 90%。
    texBodyH(key) {
      const cache = (this._bodyH = this._bodyH || {});
      if (cache[key]) return cache[key];
      const target = D.CHAR_BODY_H || 380;
      const tex = this.textures.get(key);
      if (!tex || tex.key === '__MISSING') return target;
      const img = tex.getSourceImage && tex.getSourceImage();
      if (img && img.height === (D.CHAR_CANVAS_H || 480)) return (cache[key] = target);
      if (!img || !img.width) return target;
      try {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let y0 = c.height, y1 = 0;
        for (let y = 0; y < c.height; y++) {
          for (let i = 0; i < c.width; i++) { if (d[(y * c.width + i) * 4 + 3] >= 16) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; } }
        }
        cache[key] = y1 >= y0 ? y1 - y0 + 1 : target;
      } catch (e) { cache[key] = target; }
      return cache[key];
    }
    charScale(c, pose) {
      const fs = D.figScale && D.figScale(c, pose || 'walk', this.L.seatH);
      if (fs) return fs;
      if (D.CHAR_HEAD && D.CHAR_HEAD[c]) return (this.L.seatH * D.headStd(c)) / D.CHAR_HEAD[c];
      const h = this.texBodyH(`c_${c}_walk`);
      return (this.L.seatH / h) * ((D.CHAR_INFO[c] || {}).minor ? 0.9 : 1);
    }
    fitChar(img, key) {
      const h = this.texBodyH(key || img.texture.key);
      img.setOrigin(0.5, 1);
      // v7.0.8：幫手／二廚改用身高縮放，和客人同一套 FIG_BASE.walk（以前照頭高放大，比客人大一圈）
      if (D.FIG_BASE && key && D.CHAR_HEAD && D.CHAR_HEAD[key]) return img.setScale((this.L.seatH * D.FIG_BASE.walk) / h);
      img.setScale(this.L.seatH / h);
      return img;
    }
    mkPerson(c, x) {
      const k = `c_${c}_walk`;
      const has = window.NMPlay && NMPlay.hasTex && NMPlay.hasTex(k);
      const s = this.add.image(x, this.L.floorY + 12, has ? k : 'soft').setOrigin(0.5, 1).setDepth(30);
      s.charId = c; s.setScale(this.charScale(c, 'walk'));
      const apply = () => { if (!s.scene || !s.texture) return; if (NMPlay.hasTex(k)) { s.setTexture(k); s.setOrigin(0.5, 1); s.setScale(this.charScale(c, 'walk')); } };
      if (has) apply(); else if (window.NMPlay && NMPlay.ensure) NMPlay.ensure(k).then(apply);
      return s;
    }
    // v7.0.8：坐姿／吃姿在最左邊座位時，靴子或板凳腳可能超出畫面左緣（遊戲內縮小 1/3 後仍有幾位超出 1～9px）。
    // 只把這位客人往右移到剛好不超出左緣（最多幾 px），其他座位不動；站起來走路時回到原本位置。
    texLeft(key) {
      const cache = (this._texLeft = this._texLeft || {});
      if (cache[key] !== undefined) return cache[key];
      const tex = this.textures.get(key);
      const img = tex && tex.getSourceImage && tex.getSourceImage();
      if (!img || !img.width) return 0;
      try {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let x0 = c.width;
        for (let y = 0; y < c.height && x0 > 0; y++) for (let x = 0; x < x0; x++) if (d[(y * c.width + x) * 4 + 3] >= 16) { x0 = x; break; }
        return (cache[key] = x0);
      } catch (e) { return 0; }
    }
    // v7.0.28：逐張圖記錄鞋底到畫布底部的距離（鞋底＝最低的不透明像素，alpha > 128）。
    // 人物大小不變，只調整每張貼圖的腳底偏移。
    footPad(key) {
      this._footPad = this._footPad || {};
      const measured = { c_auntie_eat: 8, c_auntie_sit: 8, c_coach_eat: 12, c_coach_sit: 12, c_engineer_eat: 12, c_engineer_sit: 12, c_exch_eat: 12, c_exch_sit: 12, c_grandpa_eat: 8, c_grandpa_sit: 8, c_granny_eat: 12, c_granny_sit: 12, c_jptour_eat: 12, c_jptour_sit: 12, c_kid_eat: 12, c_kid_sit: 12, c_lady_eat: 12, c_lady_sit: 12, c_lizhang_eat: 8, c_lizhang_sit: 8, c_newres_eat: 8, c_newres_sit: 8, c_office_eat: 12, c_office_sit: 12, c_rama_eat: 8, c_rama_sit: 8, c_rcritic_eat: 12, c_rcritic_sit: 12, c_rfisher_eat: 12, c_rfisher_sit: 12, c_rguard_eat: 12, c_rguard_sit: 12, c_rnurse_eat: 12, c_rnurse_sit: 13, c_rrider_eat: 12, c_rrider_sit: 12, c_rschoolgirl_eat: 13, c_rschoolgirl_sit: 13, c_rstudent_eat: 12, c_rstudent_sit: 12, c_rtaxi_eat: 12, c_rtaxi_sit: 12, c_student_eat: 12, c_student_sit: 13, c_taike_eat: 12, c_taike_sit: 12, c_tourist_eat: 8, c_tourist_sit: 8, c_uncle_eat: 12, c_uncle_sit: 12, c_worker_eat: 13, c_worker_sit: 13 };
      if (measured[key] !== undefined) return measured[key];
      if (this._footPad[key] !== undefined) return this._footPad[key];
      let pad = 0;
      try {
        const src = this.textures.get(key).getSourceImage();
        const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let bot = -1;
        for (let y = c.height - 1; y >= 0 && bot < 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 128) { bot = y; break; }
        pad = bot >= 0 ? c.height - 1 - bot : 0;
        if (bot < 0) return pad;
      } catch (e) { return 0; }
      this._footPad[key] = pad;
      return pad;
    }
    alignSeatFeet(m) {
      if (!m || !m.texture || !/_sit$|_eat$/.test(m.texture.key) || m.seatRank === undefined) return;
      // v7.0.28：可見鞋底的下緣對齊咖啡色橫條上緣（stallBot - counterH）
      const ledgeTop = this.L.stallBot - this.L.counterH;
      m.y = ledgeTop + this.footPad(m.texture.key) * m.scaleY;
    }
    keepSeatInside(m, pose) {
      if (m.seatShift) { m.x -= m.seatShift; m.seatShift = 0; }   // 先還原上一次的位移
      if (pose !== 'sit' && pose !== 'eat') return;
      const left = m.x + (this.texLeft(m.texture.key) - m.originX * m.width) * m.scaleX;
      if (left < 1) { m.seatShift = 1 - left; m.x += m.seatShift; }
    }
    setPose(m, pose) {
      const k = `c_${m.charId}_${pose}`;
      const apply = () => { if (!m.scene || !m.texture) return; if (NMPlay.hasTex(k)) { m.setTexture(k); m.setOrigin(D.figOriginX ? D.figOriginX(m.charId, pose) : 0.5, 1); m.setScale(this.charScale(m.charId, pose)); this.keepSeatInside(m, pose); this.alignSeatFeet(m); } };
      if (window.NMPlay && NMPlay.hasTex && NMPlay.hasTex(k)) apply();
      else if (window.NMPlay && NMPlay.ensure) NMPlay.ensure(k).then(apply);
    }
    spawnParty(party) {
      party = party || this.makeParty();
      // v7.0.22（擁有者 12/28）：一桌只畫 2–3 位人物。1 位→1、2 位→2、3 位以上→3；實際人數寫在點菜單上。
      const vis = this.shownCount(party);
      party.members = this.shownChars(party).map((c, i) => this.mkPerson(c, W + 70 + i * 60));
      this.queue.push(party);
      party.qRing = this.add.graphics().setDepth(36);
      this.layoutQueue();
      this.trySeat();
    }
    shownCount(party) {
      const n = Math.max(party.size || 0, (party.chars || []).length);
      // 加開桌數：4 張桌間距 170、5 張桌間距 128，3 位並排會疊到隔壁桌，所以 4–5 張桌最多畫 2 位。
      const nT = (this.tables && this.tables.length) || 3;
      // 5 張桌間距只有 128，2 位並排會和隔壁桌連成一片，所以 5 張桌每桌只畫 1 位。
      const cap = nT >= 5 ? 1 : nT === 4 ? 2 : 3;
      return Math.max(1, Math.min(cap, n));
    }
    shownChars(party) {
      // 畫出來的人物：第 1 位（常客／帶頭的）一定在；其餘挑最矮和最高的，畫面有高有矮。
      const all = (party.chars || []).slice(0, Math.max(party.size || 0, (party.chars || []).length));
      const k = this.shownCount(party);
      if (all.length <= k) return all;
      const ht = (c) => (D.charHt ? D.charHt(c) : 1);
      const rest = all.slice(1);
      const out = [all[0]];
      const tall = rest.reduce((a, c) => (ht(c) > ht(a) ? c : a), rest[0]);
      const short = rest.reduce((a, c) => (ht(c) < ht(a) ? c : a), rest[0]);
      [short, tall].forEach((c) => { if (out.length < k && !out.includes(c)) out.push(c); });
      rest.forEach((c) => { if (out.length < k && !out.includes(c)) out.push(c); });
      return all.filter((c) => out.includes(c));
    }
    layoutQueue() {
      const L = this.L;
      if (!this.qBadge) { this.qBadge = T(this, L.queueX, L.hud + 20, '', 18, '#ffd166').setOrigin(0.5).setDepth(37); }
      this.queue.forEach((p, qi) => {
        p.qx = L.queueX; p.qy = L.floorY + 12;
        p.members.forEach((m, mi) => {
          // 排在最前面那組的第一個人站在入口；其他人在店外排隊（不疊在一起）
          const front = qi === 0 && mi === 0;
          const tx = front ? L.queueX : W + 70 + mi * 60;
          if (Math.abs(m.x - tx) > 2) { this.tweens.killTweensOf(m); this.walk(m, tx, m.y, Math.abs(m.x - tx) * 3 + 200); }
        });
      });
      const others = this.queue.length - 1;
      const p0 = this.queue[0];
      this.qBadge.setText(p0 ? `${p0.size > 1 ? p0.size + '位' : ''}${others > 0 ? (p0.size > 1 ? '・' : '') + '+' + others + '組' : ''}` : '');
      this.qBadge.setPosition(L.queueX, L.floorY - this.standH() - 30);
    }
    // 走路：左右移動＋上下彈跳＋身體微晃（不滑、不飄、不淡出）
    walk(spr, x, y, dur, done) {
      if (Math.abs(spr.x - x) > 1) spr.setFlipX(x > spr.x);
      const y0 = y;
      this.tweens.add({ targets: spr, x, duration: dur, ease: 'Linear', onComplete: () => { spr.y = y0; spr.setAngle(0); done && done(); } });
      const steps = Math.max(1, Math.round(dur / 260));
      this.tweens.add({ targets: spr, y: { from: y0, to: y0 - 7 }, duration: 130, yoyo: true, repeat: steps - 1, ease: 'Sine.out' });
      this.tweens.add({ targets: spr, angle: { from: -3, to: 3 }, duration: 260, yoyo: true, repeat: Math.max(0, Math.round(steps / 2) - 1), onComplete: () => spr.setAngle(0) });
    }
    freeTable() { return this.tables.find((t) => !t.disabled && !t.party && !t.reserved && t.dirty <= 0); }
    trySeat() {
      while (this.queue.length) {
        const t = this.freeTable(); if (!t) break;
        const p = this.queue.shift();
        this.seatParty(p, t);
      }
      this.layoutQueue();
    }
    seatPositions(n, tx) {
      // v7.0.18：依實際人數排座位。1 人坐中間；2 人左右；3–4 人左右各一、其餘坐後排；5–6 人左右與後排一起坐。
      if (n <= 1) return [tx];
      const span = Math.min(78, Math.max(52, (this.L.tableW || 160) * 0.42));
      if (n === 2) return [tx - span, tx + span];
      const xs = [];
      for (let i = 0; i < n; i++) xs.push(tx);
      return xs;
    }
    seatDepth(m, p) {
      // v7.0.21：坐著的客人都在桌子（depth 22）後面，桌子擋住下半身；後排比前排再後面一點。
      if (m.seatBack) return 19.6 + (m.seatRank || 0) * 0.01;
      return 20.2 + (m.seatRank || 0) * 0.01;
    }
    seatLayout(n, tx) {
      // v7.0.20：回傳依身高由矮到高的座位。4 人以上：矮的坐前排並往前坐一點，
      // 頭高過桌面的菜；高的坐後排、同一排同一個高度。前排畫在菜前面，臉不會被菜蓋住。
      const y = this.L.floorY + 8; // v7.0.23：客人往下坐；實際腳底由 alignSeatFeet 對齊桌腳底部（桌子圖底部在 floorY+8）
      const slot = Math.min(196, Math.max(120, (this.tables && this.tables.length > 1) ? Math.abs(this.tables[1].x - this.tables[0].x) - 8 : 190));
      if (n <= 3) {
        // v7.0.22：一桌最多 3 位，坐近一點（原本 slot/2-22）。
        const span = n === 2 ? Math.min(50, slot / 2 - 22) : Math.min(58, slot / 2 - 22);
        const out = [];
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? tx : tx - span + (2 * span) * (i / (n - 1));
          out.push({ x, y, back: false });
        }
        return out;
      }
      const nf = n >= 5 ? 3 : 2;
      const nb = n - nf;
      const drop = 0;
      const frontX = nf === 2 ? [-52, 52] : [-74, 0, 74];
      const backX = nb === 1 ? [0] : nb === 2 ? [-66, 64] : [-112, -37, 38];
      const out = [];
      for (let k = 0; k < nf; k++) out.push({ x: tx + frontX[k], y: y + drop, back: false });
      for (let k = 0; k < nb; k++) out.push({ x: tx + backX[k], y, back: true });
      // 靠螢幕邊的桌子整組往內移，人物不被切掉
      const half = 78;
      const W = (this.scale && this.scale.width) || 720;
      let dx = 0;
      const lo = Math.min(...out.map((o) => o.x)) - half;
      const hi = Math.max(...out.map((o) => o.x)) + half;
      if (lo < 2) dx = 2 - lo;
      if (hi + dx > W - 2) dx -= (hi + dx) - (W - 2);
      if (dx) out.forEach((o) => { o.x += dx; });
      return out;
    }
    syncLegClone(m) {
      const c = m.legClone;
      if (!c || !c.scene) return;
      if (!m.active || !m.seatBack || (m.texture && !/_sit$|_eat$/.test(m.texture.key))) { c.setVisible(false); return; }
      c.setVisible(true);
      c.setTexture(m.texture.key);
      c.setOrigin(m.originX, 1);
      c.setScale(m.scaleX, m.scaleY);
      c.setPosition(m.x, m.y);
      const lip = this.L.tableLipY != null ? this.L.tableLipY : this.L.tableY + 16;
      const cut = (lip - (m.y - m.displayHeight)) / m.scaleY;
      c.setCrop(0, Math.max(0, cut), m.width, Math.max(1, m.height - Math.max(0, cut)));
    }
    ensureLegClone(m) {
      // v7.0.21：客人在桌子後面，腳和板凳從桌腳之間的空隙露出來，不再另外複製一份畫在桌子前面。
      if (m.legClone) { m.legClone.destroy(); m.legClone = null; }
      return;
      if (!m.seatBack) { if (m.legClone) m.legClone.setVisible(false); return; }
      if (!m.legClone || !m.legClone.scene) {
        m.legClone = this.add.image(m.x, m.y, m.texture.key).setOrigin(m.originX, 1).setDepth(25.2);
      }
      this.syncLegClone(m);
    }
    seatParty(p, t) {
      t.reserved = true; p.t = t.i; p.state = 'walking';
      p.qRing.clear();
      const seats = this.seatLayout(p.members.length, t.x);
      let arrived = 0;
      p.members.forEach((m, i) => {
        const ht = (o) => (D.charHt ? D.charHt(o.charId) : 1);
        const order = p.members.map((o, j) => j).sort((a, b) => ht(p.members[a]) - ht(p.members[b]) || a - b);
        const rank = order.indexOf(i);
        const seat = seats[rank] || { x: t.x, y: this.L.floorY, back: false };
        m.seatBack = !!seat.back; m.seatRank = rank;
        this.tweens.killTweensOf(m); m.setAngle(0); m.y = this.L.floorY + 12;
        const dur = 260 + Math.abs(m.x - seat.x) * 2.6;
        // 從入口沿著走道走到空板凳旁 → 坐下（換成坐姿立繪，桌子擋住腿上方）
        this.walk(m, seat.x, m.y, dur, () => {
          this.setPose(m, 'sit'); m.setFlipX(false); m.y = seat.y; this.alignSeatFeet(m); m.setDepth(this.seatDepth(m, p)); this.ensureLegClone(m);
          this.tweens.add({ targets: m, scaleY: { from: m.scaleY * 0.94, to: m.scaleY }, duration: 160, ease: 'Back.out' });
          if (++arrived === p.members.length) this.partySeated(p);
        });
      });
    }
    // 頭上的氣泡／號碼牌：一般在 seatH 上方；戴安全帽、帽子比較高的客人再往上移，不壓到頭（v7.0.5）
    headY(p) {
      let y = this.L.floorY - this.L.seatH - 6;
      ((p && p.members) || []).forEach((m) => { const f = D.CHAR_FIG && D.CHAR_FIG[m.charId]; if (f && f[4] !== undefined) y = Math.min(y, this.L.floorY - ((D.CHAR_CANVAS_H || 480) - f[4]) * this.charScale(m.charId, 'sit') - 6); });
      return y;
    }
    partySeated(p) {
      const t = this.tables[p.t]; t.reserved = false; t.party = p;
      this.parties.push(p);
      if (p.size >= 6) this.st.group6++;
      // 人數多於畫面上坐得下的：桌邊顯示「4位」
      // v7.0.22：人數改寫在點菜單「桌N · M位客人」，桌上不再放「N位」牌子（會蓋住桌上的菜）。
      if (false && p.size > p.members.length) p.sizeTag = T(this, t.x, this.L.tableY + 26, `${p.size}位`, 18, '#ffffff', { backgroundColor: '#3a1606', padding: { x: 6, y: 2 }, strokeThickness: 0 }).setOrigin(0.5).setDepth(26);
      if (p.story) this.banner(this.cfg.invite.name + ' · 常客來訪', '#ffd166');
      if (p.reg) {
        // v7.0.5（擁有者 12/17）：頭上不再寫「常客 OOO」；只有特別點單挑戰時顯示挑戰內容
        if (p.chal) p.regTag = T(this, t.x, this.headY(p) - 6, `挑戰 ${p.chal.label}`, 17, '#3a1606', { backgroundColor: p.chal ? '#ffb347' : '#ffd166', padding: { x: 6, y: 2 }, strokeThickness: 0, align: 'center' }).setOrigin(0.5, 1).setDepth(31);
        this.floatTxt(pick(p.reg.lines), t.x, this.headY(p) - 40, '#fff3b0', 22);
      }
      const day = this.cfg.day || 1;
      p.state = 'browse';
      p.browseT = this.mode === 'day' ? rnd(3, 4.5) + (day <= 3 ? 2 : day <= 6 ? 1 : 0) : 0.8;
      // v7.0.16：看菜單改放到桌面上。PR #32 正面桌若有 tableTopY／tableLipY，取桌面上緣與前緣中點；舊斜角桌用桌面高度 tableY。
      const mx = t.x;
      let my = (this.L.tableTopY != null && this.L.tableLipY != null)
        ? (this.L.tableTopY + this.L.tableLipY) / 2
        : this.L.tableY;
      // v7.0.20：4 人以上前排往前坐，菜單改靠桌面上緣，露在前排頭頂上方，不蓋臉。
      if (p.members.length >= 4 && this.L.tableLipY != null) my = this.L.tableLipY + 4;
      // v7.0.20：1–3 人同一排，菜單往桌面前緣放低，不蓋到坐著的客人（尤其阿嬤、小孩）的臉。
      else if (this.L.tableLipY != null) my = this.L.tableLipY + 8;
      p.menuIcon = this.add.container(mx, my).setDepth(23.6);
      const mg = this.add.graphics(); mg.fillStyle(0xfff3d6, 1); mg.lineStyle(3, 0x3a1606, 1);
      mg.fillRoundedRect(-30, -24, 60, 48, 8); mg.strokeRoundedRect(-30, -24, 60, 48, 8); mg.lineBetween(0, -22, 0, 22);
      mg.lineStyle(2, 0xc1121f, 1); for (let k = 0; k < 3; k++) { mg.lineBetween(-24, -12 + k * 10, -6, -12 + k * 10); mg.lineBetween(6, -12 + k * 10, 24, -12 + k * 10); }
      const dots = T(this, 0, 0, '看菜單…', 15, '#fff').setOrigin(0.5);
      p.menuIcon.add([mg, dots]);
      this.tweens.add({ targets: p.menuIcon, angle: { from: -6, to: 6 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    placeOrder(p) {
      p.state = 'wait'; p.seatT = this.st.time; p.no = ++this.st.ticketNo;
      this.st.ordered += p.order.length; this.st.lastOrderT = this.st.time;
      if (p.menuIcon) { p.menuIcon.destroy(); p.menuIcon = null; }
      // 頭上：號碼牌＋耐心圈
      const t = this.tables[p.t];
      p.head = this.add.container(t.x, this.headY(p) - (p.regTag ? 44 : 20)).setDepth(31);
      p.ring = this.add.graphics();
      const nb = this.add.circle(0, 0, 20, 0x3a1606).setStrokeStyle(3, 0xffd166);
      const nt = T(this, 0, 0, String(p.no), 20, '#ffd166', { strokeThickness: 0 }).setOrigin(0.5);
      p.head.add([p.ring, nb, nt]);
      this.makeTicket(p);
      this.layoutTickets();
      this.refreshOrderMarks();
      this.dirtyRecipe = true;
      Sfx.bell();
    }
    // ---------- 點單列：一組客人一張，照號碼由左到右，大圖示 ----------
    makeTicket(p) {
      // 菜永遠橫排一行（名稱不藏）；插圖與字放大、內距收緊；寬度隨菜數變，超出由整列左右滑動
      const n = p.order.length, h = this.L.tkH - 10, headerH = 22, nameH = 18;
      const sz = Math.min(74, h - headerH - nameH - 12);
      const cellW = Math.max(sz + 6, 82);
      const w = Math.max(200, 10 + n * cellW);
      const b = this.add.container(W + 200, this.L.tkTop + 5 + h / 2).setDepth(50);
      if (this.tkLayer) this.tkLayer.add(b);
      const glow = this.add.graphics(); glow.lineStyle(7, 0xffd166, 1); glow.strokeRoundedRect(-w / 2 - 4, -h / 2 - 3, w + 8, h + 6, 16); glow.setVisible(false);
      const g = this.add.graphics();
      g.fillStyle(0xfffdf3, 1); g.lineStyle(4, 0x3a1606, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 12); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
      g.fillStyle(0xc1121f, 1); g.fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, headerH, { tl: 10, tr: 10, bl: 0, br: 0 });
      b.add([glow, g]);
      const nb = this.add.circle(-w / 2 + 16, -h / 2 + headerH / 2 + 1, 13, 0x3a1606).setStrokeStyle(2, 0xffd166);
      const nt = T(this, -w / 2 + 16, -h / 2 + headerH / 2 + 1, String(p.no), 16, '#ffd166', { strokeThickness: 0 }).setOrigin(0.5);
      // v7.0.22：點菜單標題寫「桌N · M位客人」，M 是實際人數；置中在號碼圓圈右邊到右緣之間，太長就縮小字級。
      const tt = T(this, 0, -h / 2 + headerH / 2 + 1, `桌${p.t + 1} · ${p.size}位客人`, 16, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5);
      p.ticketTitle = tt;
      this.fitTicketTitle(p, w, !!this.cfg.banquet);
      const nextTag = T(this, w / 2 - 5, -h / 2 + headerH / 2 + 1, '先上這桌', 13, '#3a1606', { backgroundColor: '#ffd166', padding: { x: 3, y: 0 }, strokeThickness: 0 }).setOrigin(1, 0.5).setVisible(false);
      b.add([nb, nt, tt, nextTag]);
      if (this.cfg.banquet) {
        p.courseTag = T(this, 0, tt.y, '', 16, '#ffffff', { strokeThickness: 0 }).setOrigin(.5);
        b.add(p.courseTag);
      }
      p.icons = p.order.map((o, k) => {
        const ix = -w / 2 + 5 + cellW * (k + 0.5), iy = -h / 2 + headerH + 2 + sz / 2;
        const d = D.DISH[o], parts = [];
        const plated = addPlated(this, ix, iy, d, { w: sz, h: sz * 0.72, beerH: sz * 0.95 });
        const im = plated.food;
        parts.push(plated);
        const stB = { fryer: '炸', steamer: '蒸', stew: '燉', cold: '小' }[d.station]; if (stB) parts.push(T(this, ix - sz / 2 + 6, iy - sz / 2 + 7, stB, 14, '#fff', { backgroundColor: '#c1121f', padding: { x: 2, y: 0 }, strokeThickness: 0 }).setOrigin(0.5));
        const nm = d.beer ? D.drinkName(o, this.cfg.chilled) : d.name;
        parts.push(T(this, ix, iy + sz / 2 + 7, nm, nm.length > 4 ? 14 : 16, '#3a1606', { stroke: '#ffffff', strokeThickness: 3 }).setOrigin(0.5));
        b.add(parts);
        const check = T(this, ix, iy, '✓', 56, '#22c55e', { stroke: '#ffffff', strokeThickness: 5 }).setOrigin(0.5).setVisible(false); b.add(check);
        const z = this.add.zone(ix, iy, cellW, sz + 16).setInteractive(); z.role = { type: 'tkitem', p, k }; b.add(z);
        return { parts, check, im };
      });
      const barBg = this.add.rectangle(0, h / 2 - 7, w - 16, 7, 0x000000, 0.25).setOrigin(0.5);
      const bar = this.add.rectangle(-(w - 16) / 2, h / 2 - 7, w - 16, 7, 0x4ade80).setOrigin(0, 0.5);
      b.add([barBg, bar]);
      p.glow = glow; p.nextTag = nextTag;
      p.ticket = b; p.bar = bar; p.barW = w - 16; p.tw = w; p.th = h;
    }
    fitTicketTitle(p, w, banquet) {
      const tt = p.ticketTitle; if (!tt) return;
      w = w || p.tw || 200;
      const left = -w / 2 + 32;
      const tagOn = p.nextTag && p.nextTag.visible;
      const right = w / 2 - (tagOn ? 5 + p.nextTag.width + 4 : 6);
      let size = 16;
      tt.setFontSize(size);
      while (tt.width > right - left && size > 10) { size -= 1; tt.setFontSize(size); }
      if (banquet) { tt.setOrigin(0, 0.5); tt.x = left; }   // 辦桌：右邊留給「第N道 · N秒」
      else { tt.setOrigin(0.5); tt.x = (left + right) / 2; }
    }
    layoutTickets() {
      const list = this.parties.filter((p) => p.ticket && p.ticket.active && p.state === 'wait').sort((a, b) => a.no - b.no);
      const gap = 8, pad = 10;
      let x = pad, contentW = pad;
      list.forEach((p) => {
        const tw = p.tw || 226;
        p.tkBase = x + tw / 2;
        x += tw + gap;
        contentW = x - gap + pad;
      });
      this.tkContentW = contentW;
      if (contentW <= W) {
        const shift = (W - contentW) / 2;
        list.forEach((p) => { p.tkBase += shift; });
        this.tkMaxScroll = 0; this.tkScroll = 0; this.tkScrollV = 0;
      } else {
        this.tkMaxScroll = contentW - W;
        this.tkScroll = clamp(this.tkScroll || 0, 0, this.tkMaxScroll);
      }
      this.applyTkScroll(true);
    }
    applyTkScroll(animate) {
      const list = this.parties.filter((p) => p.ticket && p.ticket.active && p.state === 'wait');
      list.forEach((p) => {
        const x = (p.tkBase || 0) - (this.tkScroll || 0);
        p.tkX = x;
        if (!p.ticket) return;
        this.tweens.killTweensOf(p.ticket);
        if (animate && p.ticket.x > W - 20) { p.ticket.x = W + 130; this.tweens.add({ targets: p.ticket, x, duration: 260, ease: 'Cubic.out' }); }
        else p.ticket.x = x;
      });
      if (this.tkFadeL) this.tkFadeL.draw((this.tkScroll || 0) > 1);
      if (this.tkFadeR) this.tkFadeR.draw((this.tkMaxScroll || 0) > 1 && (this.tkScroll || 0) < this.tkMaxScroll - 1);
    }
    openTicketModal(p, k) {
      this.closeTicketModal();
      if (!p || !p.order) return;
      const ki = (k >= 0 && !p.got[k]) ? k : Math.max(0, p.got.findIndex((g) => !g));
      if (p.order[ki] && !p.got[ki]) {
        this.sel = { p, k: ki }; this.rcSig = ''; this.dirtyRecipe = true; this.drawRecipe();
        const d0 = D.DISH[p.order[ki]]; const st = d0 && (d0.beer ? 'drinks' : d0.station || 'wok');
        if (st && this.views[st] && this.view !== st) this.switchView(st);
      }
      const overlay = this.add.rectangle(W / 2, H / 2, W + 8, H + 8, 0x000000, 0.48).setDepth(280).setInteractive();
      overlay.role = { type: 'btn', fn: () => this.closeTicketModal() };
      const n = p.order.length, cell = Math.min(148, (W - 76) / n), cardW = Math.min(W - 36, Math.max(440, 40 + n * cell)), cardH = 360;
      const card = this.add.container(W / 2, H / 2).setDepth(281);
      const bg = this.add.graphics();
      bg.fillStyle(0xfffdf3, 1); bg.lineStyle(5, 0x3a1606, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22); bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
      bg.fillStyle(0xc1121f, 1); bg.fillRoundedRect(-cardW / 2 + 3, -cardH / 2 + 3, cardW - 6, 56, { tl: 19, tr: 19, bl: 0, br: 0 });
      card.add(bg);
      const title = `桌${p.t + 1}　#${p.no}`;
      card.add(T(this, 0, -cardH / 2 + 30, title, 26, '#ffffff', { strokeThickness: 0 }).setOrigin(0.5));
      const timeTxt = T(this, 0, -cardH / 2 + 78, `剩餘 ${Math.max(0, Math.ceil(p.pat || 0))} 秒`, 20, '#3a1606', { strokeThickness: 0 }).setOrigin(0.5);
      card.add(timeTxt);
      p.order.forEach((o, i) => {
        const d = D.DISH[o], ix = (i - (n - 1) / 2) * cell, iy = 20, sz = Math.min(118, cell - 10);
        const plated = addPlated(this, ix, iy - 10, d, { w: sz, h: sz * 0.72, beerH: sz * 0.95 });
        const im = plated.food;
        card.add(plated);
        card.add(T(this, ix, iy + sz / 2 + 8, d.beer ? D.drinkName(o, this.cfg.chilled) : d.name, 20, '#3a1606', { stroke: '#ffffff', strokeThickness: 3 }).setOrigin(0.5));
        if (p.got[i]) {
          plated.setAlpha(0.35);
          card.add(T(this, ix, iy - 10, '✓', 72, '#22c55e', { stroke: '#ffffff', strokeThickness: 6 }).setOrigin(0.5));
        }
        const z = this.add.zone(ix, iy, cell - 8, 180).setInteractive(); z.role = { type: 'tkitem', p, k: i }; card.add(z);
      });
      const xbtn = this.add.container(cardW / 2 - 28, -cardH / 2 + 28);
      const xg = this.add.graphics(); xg.fillStyle(0x3a1606, 1); xg.fillCircle(0, 0, 22); xg.lineStyle(3, 0xffd166, 1); xg.strokeCircle(0, 0, 22);
      const xt = T(this, 0, -1, '×', 32, '#ffd166', { strokeThickness: 0 }).setOrigin(0.5);
      const xz = this.add.zone(0, 0, 52, 52).setInteractive(); xz.role = { type: 'btn', fn: () => this.closeTicketModal() };
      xbtn.add([xg, xt, xz]); card.add(xbtn);
      this.tkModal = { overlay, card, p, timeTxt };
      Sfx.click();
    }
    closeTicketModal() {
      if (!this.tkModal) return;
      const m = this.tkModal; this.tkModal = null;
      if (m.overlay && m.overlay.active) m.overlay.destroy();
      if (m.card && m.card.active) m.card.destroy();
    }
    ticketAt(x, y) {
      const L = this.L; if (y < L.tkTop || y > L.tkTop + L.tkH) return null;
      return this.parties.find((p) => p.state === 'wait' && p.ticket && p.ticket.active && Math.abs(x - p.ticket.x) < p.tw / 2) || null;
    }
    nextParty() {
      let best = null;
      this.parties.forEach((p) => { if (p.state === 'wait' && p.got.some((g) => !g) && (!best || p.no < best.no)) best = p; });
      return best;
    }
    refreshOrderMarks() {
      if (this.mode !== 'day') return;
      const nx = this.nextParty();
      this.parties.forEach((p) => {
        if (!p.glow || !p.ticket || !p.ticket.active) return;
        const on = p === nx; p.glow.setVisible(on); p.nextTag.setVisible(on); this.fitTicketTitle(p, p.tw, !!this.cfg.banquet);
        if (on && !p.glowTw) p.glowTw = this.tweens.add({ targets: p.glow, alpha: { from: 1, to: 0.35 }, duration: 450, yoyo: true, repeat: -1 });
      });
    }
    refreshTicket(p) { p.icons.forEach((ic, k) => { ic.check.setVisible(p.got[k]); ic.parts.forEach((x) => x.setAlpha(p.got[k] ? 0.3 : 1)); }); this.dirtyRecipe = true; }
    // v5 送錯菜：評分 −5、客人擺臭臉（頭上冒生氣立繪）、耐心下降、這桌之後的菜少給一點；菜退回盤子，不另外扣錢
    wrongDish(party, table, dish) {
      if (this.mode !== 'day' || !party) return;
      const st = this.st, now = st.time;
      if (party._wrongT !== undefined && now - party._wrongT < 1.2) return; // 同一次拖放只算一次
      party._wrongT = now;
      if (dish && dish.key) this.mistake(dish.key, 'wrong');
      const mm = (this.cfg.event && this.cfg.event.mistakeMul) || 1;
      st.wrongN = (st.wrongN || 0) + 1; st.wrongScore = Math.min(D.WRONG.cap * mm, (st.wrongScore || 0) + D.WRONG.score * mm);
      party.pat = Math.max(1, party.pat - party.patMax * D.WRONG.pat);
      party.tipCut = Math.min(D.WRONG.tipCutMax, (party.tipCut || 0) + D.WRONG.tipCut);
      Sfx.angry();
      this.setFace(party, 'a');
      party.members.forEach((m) => m.active && this.tweens.add({ targets: m, x: m.x + 5, duration: 60, yoyo: true, repeat: 3 }));
      const y = this.headY(party) - 10;
      const em = this.add.container(table.x, y + 20).setDepth(90);
      const bg = this.add.graphics(); bg.fillStyle(0xffffff, 1); bg.fillRoundedRect(-70, -32, 140, 56, 18); bg.lineStyle(3, 0xc1121f, 1); bg.strokeRoundedRect(-70, -32, 140, 56, 18);
      bg.fillStyle(0xffffff, 1); bg.fillTriangle(-8, 22, 8, 22, 0, 36);
      const face = this.add.image(-32, -4, 'c_uncle_a'); face.setDisplaySize(48, 52);
      em.add([bg, face, T(this, 24, -4, '臭臉', 22, '#c1121f', { strokeThickness: 0 }).setOrigin(0.5)]);
      this.tweens.add({ targets: em, y, duration: 220, ease: 'Back.out' });
      this.tweens.add({ targets: em, alpha: 0, delay: 1500, duration: 300, onComplete: () => em.destroy() });
      this.floatTxt(`送錯菜 −${D.WRONG.score} 分`, table.x, this.L.tableY - 110, '#ff5a4f', 24);
      this.time.delayedCall(1800, () => { if (party.state === 'wait' && party.pat / party.patMax > 0.25) this.setFace(party, 'w'); });
    }
    // v5 每道菜的失誤紀錄（結算頁「哪道菜出錯」＋小提示用）：burnt 燒焦、wrong 送錯桌、meh 沒做到完美、waste 倒掉
    mistake(key, kind) {
      if (this.mode !== 'day' || !key) return;
      const M = (this.st.mist = this.st.mist || {}); const o = (M[key] = M[key] || { burnt: 0, wrong: 0, meh: 0, waste: 0 }); o[kind]++;
    }
    mistakeFood(station, f, kind) {
      if (!f) return; let key = D.dishKey(station, f.ing, f.season);
      if (!D.DISH[key] && D.DISH[D.dishKey(station, f.ing, null)]) key = D.dishKey(station, f.ing, null);
      this.mistake(key, kind);
    }
    setFace(p, f) {
      if (p.face === f) return; p.face = f;
      p.members.forEach((m) => { if (f === 'a') m.setTint(0xffb3a8); else m.clearTint(); });
    }
    dropTicket(p) {
      if (this.tkModal && this.tkModal.p === p) this.closeTicketModal();
      if (p.head) { p.head.destroy(); p.head = null; }
      if (p.ticket && p.ticket.active) { const tk = p.ticket; this.tweens.add({ targets: tk, scale: 0, duration: 200, onComplete: () => tk.destroy() }); }
      this.time.delayedCall(210, () => this.layoutTickets());
    }
    startEating(p) {
      if (p.story) this.st.storyDone = true;
      this.st.completed = (this.st.completed || 0) + 1;
      p.state = 'eat'; this.setFace(p, 'h');
      if (this.mode === 'day') (this.st.guests = this.st.guests || []).push(this.guestRec(p, false));
      this.dropTicket(p);
      const dur = this.mode === 'day' ? 2200 + 350 * p.order.length : 1300;
      p.eatT = dur / 1000;
      p.members.forEach((m, i) => { this.setPose(m, 'eat'); /* v7.0.28：吃東西時腳底維持在咖啡色橫條上緣，不再往上跳動 */ this.alignSeatFeet(m); });
      this.floatTxt(pick(['好吃！', '讚啦！', '夠味！', '再來一盤！', '好呷！']), this.tables[p.t].x, this.headY(p) - 20, '#ffffff', 26);
      if (p.reg) {
        let good = p.pat / p.patMax > 0.35;
        // 評論家比較嚴格：沒送錯、至少一半的菜是完美火候
        if (p.reg.critic) good = good && p._wrongT === undefined && (p.nPerf || 0) * 2 >= (p.nServed || 1);
        const ch = p.chal, chOk = ch ? this.chalResult(p) : null;
        (this.st.regVisits = this.st.regVisits || []).push({ id: p.reg.id, good, ch: ch ? ch.type : null, chOk, friends: !!p.reg.withFriends, critic: !!p.reg.critic });
        const tx = this.tables[p.t].x;
        if (ch) {
          if (chOk) {
            const add = Math.round(((p.bill || 0) * D.REG_CHALLENGE.reward.tip) / 5) * 5;
            if (add > 0) { this.addMoney(add, tx, this.headY(p) - 90, `挑戰成功 +$${add}`); this.st.tipIn = (this.st.tipIn || 0) + add; }
            else this.floatTxt('挑戰成功！', tx, this.headY(p) - 90, '#ffd166', 26);
            this.goldDust.explode(30, tx, this.headY(p) - 40);
          } else this.floatTxt('挑戰失敗…', tx, this.headY(p) - 90, '#ffb3a8', 24);
        }
        if (good) this.floatTxt(`${p.reg.name}好感 +${1 + (chOk ? D.REG_CHALLENGE.reward.aff : 0)}`, tx, this.headY(p) - 60, '#ffd166', 22);
        const ev = this.cfg.event;
        if (good && p.reg.critic && ev && ev.criticTip) { const add = Math.round(((p.bill || 0) * ev.criticTip) / 5) * 5; if (add > 0) { p.bill += add; this.st.tipIn = (this.st.tipIn || 0) + add; this.time.delayedCall(500, () => this.floatTxt(`評論家大推！+$${add}`, tx, this.headY(p) - 120, '#ffd166', 28)); } }
      }
    }
    chalResult(p) {
      const ch = p.chal, el = this.st.time - (p.seatT || 0);
      if (ch.type === 'fast') return el <= ch.limit;
      if (ch.type === 'fire') return !!ch.ok && !ch.miss;
      if (ch.type === 'nobasil') return p._wrongT === undefined;
      if (ch.type === 'combo') return p.pat / p.patMax > 0.3;
      return false;
    }
    // 常客頭上的挑戰標籤（60 秒挑戰顯示倒數）
    chalTick() {
      if (this.mode !== 'day') return;
      this._chalT = (this._chalT || 0) + 1; if (this._chalT % 15) return;
      this.parties.forEach((p) => {
        if (!p.chal || !p.regTag || !p.regTag.active || p.state === 'eat') return;
        let t = `挑戰 ${p.chal.label}`;
        if (p.chal.type === 'fast') { const left = Math.max(0, Math.ceil(p.chal.limit - (this.st.time - (p.seatT || 0)))); t = `挑戰 ${left > 0 ? left + '秒內上菜' : '超時了…'}`; }
        if (p.regTag.text !== t) p.regTag.setText(t);
      });
    }
    // 結算「客人留言」：記下今天每組客人是誰、等多久、吃了什麼（留言用他們的頭像，不再每句都同一張臉）
    guestRec(p, angry) {
      const m = (p.members || [])[0];
      return { c: (m && m.charId) || (p.chars || [])[0], reg: p.reg ? p.reg.id : null, angry: !!angry, wait: Math.round(this.st.time - (p.seatT === undefined ? this.st.time : p.seatT)),
        patR: p.patMax ? p.pat / p.patMax : 1, srv: (p.srv || []).slice(), wrong: p._wrongT !== undefined, order: (p.order || []).slice() };
    }
    partyLeave(p, angry) {
      if (angry && this.mode === 'day' && p.state !== 'angry' && p.state !== 'leaving') (this.st.guests = this.st.guests || []).push(this.guestRec(p, true));
      const t = p.t >= 0 ? this.tables[p.t] : null;
      const seated = t && t.party === p;
      p.state = angry ? 'angry' : 'leaving';
      if (p.menuIcon) { p.menuIcon.destroy(); p.menuIcon = null; }
      if (p.sizeTag) { p.sizeTag.destroy(); p.sizeTag = null; }
      if (p.regTag) { p.regTag.destroy(); p.regTag = null; }
      this.parties = this.parties.filter((x) => x !== p);
      this.dropTicket(p);
      if (seated) {
        t.party = null;
        t.food.forEach((f) => f.destroy()); t.food = [];
        if (this.mode === 'day') this.makeMess(t, p.bill || 0);
        else this.time.delayedCall(900, () => this.startPracticeOrder());
      }
      this.refreshOrderMarks();
      if (angry) { this.setFace(p, 'a'); Sfx.angry(); this.floatTxt('氣死了！不吃了！', t ? t.x : this.L.queueX, this.headY(p), '#ff5a4f', 26); }
      // 站起來 → 沿著走道走出店（左邊出口）
      p.members.forEach((m, i) => {
        this.tweens.killTweensOf(m); m.setAngle(0);
        if (m.legClone) { m.legClone.destroy(); m.legClone = null; }
        if (angry) this.tweens.add({ targets: m, x: m.x + 5, duration: 45, yoyo: true, repeat: 4 });
        this.time.delayedCall(angry ? 260 : 120 + i * 120, () => {
          if (!m.active) return;
          this.setPose(m, 'walk'); m.y = this.L.floorY + 12; m.setDepth(30);
          const speed = angry ? 1.1 : 2.1;
          this.walk(m, -80 - i * 60, m.y, (m.x + 80) * speed + 100, () => m.destroy());
        });
      });
      if (p.qRing) p.qRing.destroy();
      this.time.delayedCall(400, () => this.trySeat());
      this.dirtyRecipe = true;
    }
    // 客人走後：桌上留下錢（點一下收錢＋收拾）
    makeMess(t, bill) {
      t.dirty = 1; this.st.messes++;
      const tw = D.TABLES[this.cfg.tableLv || 0].w;
      t.mess = this.add.container(t.x, this.L.tableY).setDepth(23);
      const m = this.add.image(-tw * 0.18, 2, 'mess'); m.setScale(Math.min(80, tw * 0.5) / m.width); t.mess.add(m);
      if (bill > 0) {
        for (let k = 0; k < 3; k++) { const c = this.add.image(tw * 0.18 + k * 8, -6 - k * 6, 'coin').setDisplaySize(34, 34); t.mess.add(c); }
        t.mess.add(T(this, tw * 0.2, -46, `$${bill}`, 22, '#ffd166').setOrigin(0.5));
        t.cash = bill;
        this.tweens.add({ targets: t.mess, scale: { from: 0.96, to: 1.06 }, duration: 500, yoyo: true, repeat: -1 });
      }
      t.mess.setAlpha(0); this.tweens.add({ targets: t.mess, alpha: 1, duration: 250 });
      if (this.cfg.helper) this.helperQueue();
    }
    // v5 收桌和收錢分開：who＝undefined（玩家自己點）／'end'（打烊）／'waiter'（外場）會收錢；
    // 'lady'（清潔阿姨）2 級以上才收錢；'auto'（洗碗機）只收碗盤。沒收的錢留在桌角，點一下或幫手經過就收
    collectCash(t, label) {
      if (!t.cash) return; const v = t.cash; t.cash = null;
      this.addMoney(v, t.x, this.L.tableY - 40, `${label || '收錢'} +$${v}`);
      if (t.coinObj) { const c = t.coinObj; t.coinObj = null; this.tweens.killTweensOf(c); this.tweens.add({ targets: c, y: c.y - 30, alpha: 0, duration: 260, onComplete: () => c.destroy() }); }
      if (t.mess) t.mess.list.filter((o) => (o.texture && o.texture.key === 'coin') || o.text).forEach((o) => o.setVisible(false));
    }
    leaveCoins(t) {
      if (!t.cash || t.coinObj) return;
      const tw = Math.min(D.TABLES[this.cfg.tableLv || 0].w, this.L.tableW);
      const c = this.add.container(t.x + tw * 0.32, this.L.tableY - 4).setDepth(24);
      for (let k = 0; k < 2; k++) c.add(this.add.image(k * 7, -k * 6, 'coin').setDisplaySize(28, 28));
      c.add(T(this, 4, -34, `$${t.cash}`, 18, '#ffd166').setOrigin(0.5));
      t.coinObj = c; this.tweens.add({ targets: c, scale: { from: 0.95, to: 1.08 }, duration: 520, yoyo: true, repeat: -1 });
    }
    cleanTable(t, who) {
      if (who === undefined && t.cash && t.dirty <= 0) { this.collectCash(t); Sfx.coin && Sfx.coin(); return; }
      if (t.dirty <= 0) { if (t.party && t.party.state === 'wait') this.say('把菜拖到這桌就好', t.x, this.L.tableY - 40); return; }
      t.dirty = 0; this.platesBack(t);
      Sfx.wipe(); this.glitter.explode(10, t.x + rnd(-40, 40), this.L.tableY - 10);
      const takes = who === undefined || who === 'end' || who === 'waiter' || (who === 'lady' && (this.cfg.helper || 0) >= 2);
      if (t.cash) { if (takes) this.collectCash(t, who === 'lady' ? '阿姨收錢' : who === 'waiter' ? '外場收錢' : '收錢'); else this.leaveCoins(t); }
      this.st.clean++; Sfx.sparkle();
      if (t.mess) { const m = t.mess; t.mess = null; this.tweens.killTweensOf(m); this.tweens.add({ targets: m, alpha: 0, scale: 0.6, duration: 220, onComplete: () => m.destroy() }); }
      this.markHint('clean');
      this.trySeat();
    }
    collectAll() { this.tables.forEach((t) => { if (t.dirty > 0) this.cleanTable(t, 'end'); else if (t.cash) this.collectCash(t); }); }
    helperQueue() {
      if (!this.helper || this.helperBusy) return;
      const t = this.tables.find((x) => x.dirty > 0) || null;
      const sp = this.spills && this.spills.find((s) => s.active && !s.dead);
      if (!t && !sp) { this.walk(this.helper, -60, this.helper.y, 800); return; }
      this.helperBusy = true;
      const tx = t ? t.x + 70 : sp.x;
      this.walk(this.helper, tx, this.helper.y, 300 + Math.abs(this.helper.x - tx) * 2, () => {
        this.tweens.add({ targets: this.helper, angle: { from: -10, to: 10 }, duration: 150, yoyo: true, repeat: 3 });
        this.time.delayedCall(t && this.cfg.specialties?.helper === 2 ? 500 : 1000, () => { if (t) this.cleanTable(t, 'lady'); else this.cleanSpill(sp, true); this.helperBusy = false; this.helperQueue(); });
      });
    }
    spawnSpill() {
      const cands = this.tables.filter((t) => t.party && t.party.state === 'wait' && !t.spill);
      if (!cands.length) return;
      const t = pick(cands);
      const s = this.add.image(t.x + rnd(-30, 30), this.L.tableY + 50, 'spill').setDepth(27).setInteractive();
      s.setScale(120 / s.width); s.role = { type: 'spill' }; s.table = t; s.left = this.cfg.rag ? 1 : 2;
      t.spill = s; (this.spills = this.spills || []).push(s);
      Sfx.splat(); this.floatTxt('打翻了！好髒…', t.x, this.L.tableY + 10, '#ffb4a8', 22);
      if (this.cfg.helper) this.helperQueue();
    }
    cleanSpill(s, byHelper) {
      if (!s || s.dead) return;
      s.left = byHelper ? 0 : s.left - 1;
      Sfx.wipe(); this.glitter.explode(8, s.x, s.y);
      if (s.left > 0) { this.tweens.add({ targets: s, scale: s.scale * 0.8, duration: 120 }); return; }
      s.dead = true; s.disableInteractive(); this.st.clean++; Sfx.sparkle();
      if (s.table) s.table.spill = null;
      this.tweens.add({ targets: s, alpha: 0, duration: 200, onComplete: () => s.destroy() });
      this.markHint('clean');
    }

    // ---------- 店貓：每天（第 2 天起）晃進來一次，摸一下有小獎勵 ----------
    spawnCat() {
      const L = this.L, xs = [(this.tables[0].x + this.tables[1].x) / 2, (this.tables[1].x + this.tables[2].x) / 2];
      const tx = pick(xs), ty = L.tableY + 46;
      const c = this.add.image(W + 60, ty, 'cat_sit').setDepth(26).setFlipX(true);
      c.setScale(84 / c.height); c.role = { type: 'cat' }; c.setInteractive();
      this.cat = c; c.petted = false;
      this.tweens.add({ targets: c, x: tx, duration: 3200, ease: 'Sine.inOut', onComplete: () => {
        if (!c.active) return; c.setFlipX(false);
        this.floatTxt('喵～ 摸摸我', tx, ty - 70, '#ffe8b8', 22); Sfx.meow();
      } });
      this.tweens.add({ targets: c, y: ty - 4, duration: 260, yoyo: true, repeat: 11 });
      this.time.delayedCall(28000, () => this.catLeave());
    }
    petCat() {
      const c = this.cat; if (!c || c.petted) return;
      c.petted = true; this.st.pets++;
      c.setTexture('cat_purr'); c.setScale(84 / c.height);
      Sfx.meow(); this.hearts.explode(16, c.x, c.y - 40);
      // 小小的好運：所有客人心情 +10%、$20 招財
      if (!this.cfg.banquet) this.parties.forEach((p) => { if (p.state === 'wait') p.pat = Math.min(p.patMax, p.pat + p.patMax * 0.1); });
      if (this.mode === 'day') this.addMoney(20, c.x, c.y - 90, '店貓招財 +$20', '#ffd166', 26);
      this.time.delayedCall(4000, () => this.catLeave());
    }
    catLeave() {
      const c = this.cat; if (!c || !c.active || c.leaving) return;
      c.leaving = true; c.disableInteractive(); c.setTexture('cat_sit'); c.setScale(84 / c.height); c.setFlipX(true);
      this.tweens.add({ targets: c, x: -80, duration: 3000, ease: 'Sine.in', onComplete: () => { c.destroy(); if (this.cat === c) this.cat = null; } });
    }

    // ---------- 練習 / 教學 ----------
    startPracticeOrder() {
      if (this.st.over) return;
      const key = this.cfg.dish;
      this.practiceKey = key;
      if (this.hudDish) this.hudDish.setText(D.DISH[key].beer ? D.drinkName(key, this.cfg.chilled) : D.DISH[key].name);
      const p = { size: 1, chars: [this.mode === 'lesson' ? 'grandpa' : pick(D.CHARS)], order: [key], got: [false], pat: 1e9, patMax: 1e9, qPat: 1e9, state: 'queue', members: [], t: -1, face: 'w' };
      this.spawnParty(p);
      const d = D.DISH[key]; const sv = d.station || 'wok'; if (this.views[sv]) this.switchView(sv, true);
    }
    lessonEvent(e) {
      (this.lessonLog = this.lessonLog || []).push(e);
      if (this.mode === 'lesson' && e === 'serve' && !this.lessonDone) {
        const g = this.lastGrade || {};
        this.lessonDone = true;
        this.clearHint();
        const cold = D.DISH[this.cfg.dish] && D.DISH[this.cfg.dish].station === 'cold';
        this.setLessonText(g.q === '完美' ? `學會了！做得很完美${g.wokhei ? '，還有鑊氣' : ''}！` : cold ? '學會了！下次記得淋對醬再裝盤。' : '學會了！下次試著在綠色區間起鍋。');
        this.time.delayedCall(1700, () => this.cb.onLessonDone && this.cb.onLessonDone(this.cfg.dish, g));
      }
    }

    // ---------- 做法列：現在要做哪道菜、每一步打勾 ----------
    selDish() {
      let s = this.sel;
      if (s && (!s.p || s.p.state !== 'wait' || s.p.got[s.k])) s = this.sel = null;
      if (!s) {
        const p = this.nextParty() || this.parties.find((x) => x.state === 'wait');
        if (!p) return null;
        // 優先挑目前料理台能做的那一道
        const ks = p.order.map((o, k) => k).filter((k) => !p.got[k]);
        const vOf = (o) => (D.DISH[o].beer ? 'drinks' : D.DISH[o].station || 'wok');
        const k = ks.find((k) => vOf(p.order[k]) === this.view);
        s = { p, k: k === undefined ? ks[0] : k, auto: true };
        if (s.k === undefined) return null;
      }
      this.curSel = s;
      return D.DISH[s.p.order[s.k]];
    }
    buildRecipe() {
      const L = this.L;
      this.rc = this.add.container(0, L.rcTop + L.rcH / 2).setDepth(52);
      this.rcSig = '';
    }
    drawRecipe() {
      const d = this.selDish(), L = this.L;
      const chips = [];
      let title = '', sub = '';
      if (!d) {
        title = this.mode === 'day' ? (this.queue.length || this.parties.length ? '等客人點菜…' : '等客人上門…') : '';
      } else {
        const s = this.curSel, vOf = d.beer ? 'drinks' : d.station || 'wok';
        title = `#${s.p.no || ''} ${d.beer ? D.drinkName(d.id, this.cfg.chilled) : d.name}`;
        if (d.tap) {
          const pouring = this.draft && this.draft.pouring;
          const mug = this.beerSlots.some((b) => b.state === 'open' && b.draft);
          chips.push({ tex: 'draft_tap', t: '按住拉霸', ok: pouring || mug }, { t: '倒到綠線', ok: mug }, { t: '上桌', ok: false });
        } else if (d.drink) chips.push({ tex: d.id, t: this.cfg.chilled ? '從冰箱拿' : '從箱子拿', ok: false }, { t: '拖到客人桌上', ok: false });
        else if (d.beer) {
          const c = this.beerSlots.some((b) => b.state), o = this.beerSlots.some((b) => b.state === 'open');
          chips.push({ tex: 'beer', t: '放上檯', ok: c }, { tex: 'opener', t: '開瓶', ok: o }, { t: '上桌', ok: false });
        } else if (vOf === 'fryer') {
          const fr = this.fryers.find((x) => x.food && x.food.ing === d.ing) || this.fryer, f = fr && fr.food && fr.food.ing === d.ing ? fr.food : null;
          chips.push({ tex: `${d.ing}_raw`, t: D.ING[d.ing].name, ok: !!f }, { t: '下鍋炸', ok: !!(f && f.p >= 1) }, { t: '甩油3下', ok: !!(f && f.shakes >= 3) });
          if (d.season) chips.push({ tex: d.season, t: D.SEASON[d.season].name, ok: !!(f && f.season === d.season) });
        } else if (vOf === 'steamer' || vOf === 'stew') {
          const u = this.pots[vOf].find((x) => x.food && x.food.ing === d.ing), f = u ? u.food : null;
          chips.push({ tex: `${d.ing}_raw`, t: D.ING[d.ing].name, ok: !!f });
          if (d.season) chips.push({ tex: d.season, t: D.SEASON[d.season].name, ok: !!(f && f.season === d.season) });
          chips.push({ t: vOf === 'steamer' ? '蒸到綠色' : '燉到綠色', ok: !!(f && f.p >= 1) }, { t: '點一下裝盤', ok: false });
        } else if (vOf === 'cold') {
          const u = this.coldBoard, f = u && u.food && u.food.ing === d.ing ? u.food : null;
          chips.push({ tex: `${d.ing}_ok`, t: D.ING[d.ing].name, ok: !!f });
          if (d.season) chips.push({ tex: d.season, t: '淋' + D.SEASON[d.season].name, ok: !!(f && f.season === d.season) });
          chips.push({ t: '點一下裝盤', ok: false });
        } else {
          const P = D.dishParts(d);
          const w = this.woks.find((x) => {
            if (!x.food || x.burnt || x.food.ing !== d.ing) return false;
            const fs = [x.food.season, x.food.season2].filter(Boolean);
            return fs.every((s) => P.seasons.includes(s));
          }) || this.woks.find((x) => x.food && x.food.ing === d.ing);
          const f = w ? w.food : null, need = D.ING[d.ing].toss || 2;
          chips.push({ opt: true, tex: 'oil', t: '+沙拉油', ok: !!(f && f.oiled) });
          chips.push({ tex: `${d.ing}_raw`, t: D.ING[d.ing].name, ok: !!f });
          const fa = (f && f.adds) || [], fs = f ? [f.season, f.season2] : [];
          P.adds.forEach((a) => chips.push({ tex: `${a}_raw`, t: '+' + D.ING[a].name, ok: fa.includes(a) }));
          P.seasons.forEach((s) => chips.push({ tex: s, t: D.SEASON[s].name, ok: fs.includes(s) }));
          chips.push({ t: `翻炒${f ? ' ' + Math.min(f.tosses, need) + '/' + need : need > 2 ? ' ' + need + '下' : ''}`, ok: !!(f && f.tosses >= need) }, { t: '熟了裝盤', ok: !!(f && f.p >= 1) });
        }
        if (vOf !== this.view && this.views[vOf]) sub = `→ 切到「${D.TABS.find((t) => t.id === vOf).name}」`;
      }
      const sig = title + '|' + sub + '|' + chips.map((c) => c.t + (c.ok ? 1 : 0)).join(',');
      if (sig === this.rcSig) return;
      this.rcSig = sig;
      const rc = this.rc; rc.removeAll(true);
      const tt = T(this, 16, 0, title, title.length > 8 ? 17 : 20, '#c1121f', { stroke: '#fff3d6', strokeThickness: 2 }).setOrigin(0, 0.5);
      rc.add(tt);
      const left = 16 + Math.max(130, tt.width + 10);
      const maxX = W - 18;
      const avail = Math.max(80, maxX - left);
      const specs = chips.map((c) => {
        const lbl = T(this, 0, 0, (c.ok ? '✓' : '') + c.t, 14, c.ok ? '#15803d' : c.opt ? '#8a6a3a' : '#3a1606', { strokeThickness: 0 }).setOrigin(0, 0.5);
        const iw = c.tex ? 22 : 0;
        return { c, lbl, iw, cw: Math.min(avail, iw + lbl.width + 12) };
      });
      const rows = [];
      let row = [], rw = 0;
      specs.forEach((s) => {
        if (row.length && rw + s.cw > avail) { rows.push(row); row = []; rw = 0; }
        row.push(s); rw += s.cw + 4;
      });
      if (row.length) rows.push(row);
      const nR = Math.max(1, rows.length);
      const chipH = Math.min(34, Math.max(22, (L.rcH - 8) / nR - 2));
      const half = chipH / 2;
      const totalH = nR * chipH + (nR - 1) * 3;
      rows.forEach((items, ri) => {
        let x = left;
        const y = -totalH / 2 + ri * (chipH + 3) + chipH / 2;
        items.forEach((s) => {
          const { c, lbl, iw, cw } = s;
          const g = this.add.graphics();
          g.fillStyle(c.ok ? 0xdcfce7 : c.opt ? 0xfff7e6 : 0xffffff, 1); g.fillRoundedRect(x, y - half, cw, chipH, 9);
          g.lineStyle(2, c.ok ? 0x16a34a : c.opt ? 0xc9a46a : 0x3a1606, 1);
          if (c.opt) { for (let k = 0; k < cw; k += 10) { g.lineBetween(x + k, y - half, x + Math.min(cw, k + 5), y - half); g.lineBetween(x + k, y + half, x + Math.min(cw, k + 5), y + half); } }
          else g.strokeRoundedRect(x, y - half, cw, chipH, 9);
          rc.add(g);
          if (c.tex) {
            const im = this.add.image(x + 5 + 9, y, c.tex);
            im.setScale(Math.min(20 / im.width, 20 / im.height, 0.36));
            rc.add(im);
          }
          lbl.setPosition(x + 6 + iw, y); rc.add(lbl);
          x += cw + 4;
        });
      });
      if (sub) rc.add(T(this, W - 18, 0, sub, 16, '#ffffff', { backgroundColor: '#c1121f', padding: { x: 6, y: 4 }, strokeThickness: 0 }).setOrigin(1, 0.5));
    }

    // ---------- 雜項特效 ----------
    floatTxt(s, x, y, color, size) {
      const t = T(this, clamp(x, 100, W - 100), y, s, size || 26, color || '#fff').setOrigin(0.5).setDepth(220);
      this.tweens.add({ targets: t, y: y - 60, alpha: { from: 1, to: 0 }, duration: 1200, ease: 'Cubic.out', onComplete: () => t.destroy() });
    }
    say(s, x, y) { this.lastSay = s; this.floatTxt(s, x, y, '#fff7e0', 22); Sfx.bad(); }
    banner(s, color) {
      // 座位區橫幅：系統黑體，中文逐字換行、優先在標點處斷行；太高再縮小字級。
      const padX = 28, pop = 1.08;
      const maxW = Math.floor((W - padX * 2) / pop);
      const topLimit = (this.L.hud || 76) + 8;
      const botLimit = this.L.kTop - 8;
      const maxH = Math.max(72, botLimit - topLimit);
      const brk = /[：:，,、。；;！!？?\s]/;
      const wrapCjk = (text, obj) => {
        const ctx = obj.context;
        const limit = Math.max(40, (obj.style && obj.style.wordWrapWidth) || maxW);
        const lines = [];
        String(text).split(/\n/).forEach((para) => {
          let line = '';
          for (let i = 0; i < para.length; i++) {
            const ch = para[i];
            const trial = line + ch;
            if (line && ctx.measureText(trial).width > limit) {
              let cut = -1;
              for (let j = line.length - 1; j > Math.floor(line.length * 0.35); j--) {
                if (brk.test(line[j])) { cut = j + 1; break; }
              }
              if (cut > 0) { lines.push(line.slice(0, cut).trimEnd()); line = line.slice(cut) + ch; }
              else { lines.push(line); line = ch; }
            } else line = trial;
          }
          if (line) lines.push(line);
        });
        return lines;
      };
      const mk = (sz) => {
        const stroke = Math.max(6, Math.round(sz / 6));
        return T(this, W / 2, this.L.kTop - 170, s, sz, color || '#fff', {
          stroke: '#3a1606', strokeThickness: stroke, align: 'center',
          wordWrap: { width: Math.max(80, maxW - stroke), useAdvancedWrap: true, callback: wrapCjk },
        }).setOrigin(0.5).setDepth(230);
      };
      let size = 60, t = mk(size);
      t.setName('nmBanner');
      const tooTall = () => t.height > maxH + 2 || t.height > size * 2.85;
      while (size > 28 && (t.width > maxW + 2 || tooTall())) {
        t.destroy();
        size -= 2;
        t = mk(size);
        t.setName('nmBanner');
      }
      let y = this.L.kTop - 170;
      const hh = t.height;
      if (y - hh / 2 < topLimit) y = topLimit + hh / 2;
      if (y + hh / 2 > botLimit) y = Math.max(topLimit + hh / 2, botLimit - hh / 2);
      t.setPosition(W / 2, y);
      this._banner = t;
      t.setScale(0.3);
      const backOut = (v) => { v = v - 1; const o = 0.7; return v * v * ((o + 1) * v + o) + 1; };
      this.tweens.add({ targets: t, scale: 1, duration: 300, ease: backOut });
      this.tweens.add({ targets: t, alpha: 0, delay: 1300, duration: 400, onComplete: () => { if (this._banner === t) this._banner = null; t.destroy(); } });
    }
