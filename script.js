(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const legacyStorageKey = 'dcc-play-by-post-v1';
  const accountTokenKey = 'dcc-account-token-v1';
  const accountCampaignKey = 'dcc-account-campaign-v1-';
  const accountInfoKey = 'dcc-account-info-v1';
  const accountPendingKey = 'dcc-account-pending-v1-';
  let storageKey = legacyStorageKey;
  const statNames = ['Strength', 'Intelligence', 'Constitution', 'Dexterity', 'Charisma'];
  const statKeys = ['strength', 'intelligence', 'constitution', 'dexterity', 'charisma'];
  const rules = [
    ['Core check', 'Playing the Game · Chapter 2', 'Roll d20 + the relevant Stat modifier + Skill rank. Meet or exceed the GM’s difficulty to succeed. A stat-only check adds no Skill rank.'],
    ['Difficulty', 'Playing the Game · Chapter 2', 'Unopposed Skill: 10 + twice the floor. Opposed Skill: 10 + opponent’s relevant modifier + floor. Stat check: 10 + floor. The GM may set another fitting difficulty.'],
    ['Advantage and disadvantage', 'Playing the Game · Chapter 2', 'Roll an extra d20 and keep the higher result with Advantage or lower with Disadvantage. One of each cancels; multiple instances do not stack.'],
    ['Degrees of success', 'Playing the Game · Chapter 2', 'Natural 20 is a Critical Hit. Success by 10+ is Amazing. A miss by 1–2 is a Near Miss; miss by 3–9 is a Standard Fail; miss by 10+ is a Major Fail. Natural 1 is a Critical Fail.'],
    ['AI Favor', 'Playing the Game · Chapter 2', 'Spend 1 AI Favor before the GM announces the outcome to reroll a d20, except a Natural 1. Once per round, it can instead grant an extra non-Attack combat Action.'],
    ['Combat round', 'Playing the Game · Chapter 2', 'Mobs declare actions, crawlers may react with Interrupts, Mob attacks resolve, crawlers take remaining actions, then end-of-round effects resolve. Crawlers normally get two Actions.'],
    ['Attack check', 'Combat · Chapter 2', 'Roll d20 + Attack Skill rank + relevant Stat modifier against the target’s Evade. A hit deals the listed damage. Melee usually uses Strength; ranged usually uses Dexterity; most attack Spells use Intelligence.'],
    ['Combat degrees', 'Combat · Chapter 2', 'An Amazing Success adds current floor damage. A Natural 20 doubles base damage dice. A Major Fail on Evade takes extra damage equal to floor; a Critical Fail on Evade doubles damage.'],
    ['Evade', 'Combat · Chapter 2', 'Evade is an Interrupt Action. Roll d20 + Dexterity modifier separately for each incoming attack. A successful Evade avoids a direct attack; Evading an Area Attack halves its damage.'],
    ['Health Bar', 'Health Menu · Chapter 2', 'Crawler Health Bars have 10 slots. Each slot is worth the Constitution modifier. Apply damage by crossing off slots until the remaining damage cannot fill another slot; that remainder is ignored.'],
    ['Dying', 'Health Menu · Chapter 2', 'At 0% Health, a crawler is Dying and cannot act. Heal to at least one slot before a number of rounds equal to Constitution modifier expires or the crawler dies.'],
    ['Healing and rests', 'Health Menu · Chapter 2', 'Healing restores Health Bar slots. A 2-hour short rest restores 5 slots and half of maximum Mana. An 8-hour long rest restores full Health and Mana and removes Fatigued.'],
    ['Mana and spells', 'Character Creation · Chapter 3', 'Maximum Mana equals the Intelligence score. Casting a non-scroll Spell spends its listed Mana cost. Spells cannot normally be attempted untrained; scrolls are an exception.'],
    ['Movement', 'Exploration · Chapter 2', 'Default Move is 20 feet and a Step is 10 feet per Action. Difficult terrain costs extra movement. Climbing, swimming, and crawling also cost extra unless an ability says otherwise.'],
    ['Helping', 'Actions · Chapter 2', 'Outside combat, Help adds 1d2 to another crawler’s non-combat Skill check without the Skill, or 1d6 if trained. Stat checks cannot receive aid.'],
    ['Untrained skills', 'Core Mechanic · Chapter 2', 'An untrained Attack or Utility Skill check is made with Disadvantage and adds no Skill rank. Spells and Passive Skills cannot normally be attempted untrained.'],
    ['Skill advancement', 'Crawler Advancement · Chapter 3', 'Mark a Skill after attempting its check. At its advancement interval, roll d20 against its current rank; matching or beating the rank raises it by one, subject to its limit.'],
    ['Stat modifiers', 'Core Stats · Chapter 2', 'Stat scores 1–2 give +1; 3–5 +2; 6–9 +3; 10–19 +4; 20–49 +5; 50–99 +6; 100–149 +7; then the modifier increases by one for each listed score band.'],
    ['Rest of day', 'Time · Chapter 2', 'A dungeon day lasts 30 hours. Track floor-collapse time and ability cooldowns in game time; some effects reset when a crawler reaches a new floor.'],
    ['Popularity', 'Story Elements · Chapter 6', 'Popularity reflects views, followers, and favorites. Dramatic or entertaining moments can raise it; boring or avoided scenes can lower it. The GM awards changes for notable play.'],
    ['Safety and PvP', 'Before Starting Play · Introduction', 'Agree on boundaries and PvP expectations before play. PvP is optional and off by default; check in when intense themes or conflicts arise.'],
    ['Looting', 'Loot · Chapter 4', 'Loot boxes are rewards, not physical containers found in the dungeon. Defeated Mobs can be looted after combat; bosses typically provide a map.'],
    ['Travel pace', 'Exploration · Chapter 2', 'Fast travel is quicker but hinders noticing danger; slow travel improves checks to notice danger and navigate. The GM sets travel time based on the route and circumstances.'],
    ['Feral', 'Plot Artifacts · Chapter 6', 'Feral creatures have been touched by the Nothing. They are insane and violent; the rulebook gives them additional floor-scaled Strength- and Dexterity-based attack bonuses.']
  ];

  const freshCharacter = () => ({
    name: 'New Crawler', race: 'Human', class: '', pronouns: '', level: 1,
    crawlerNumber: '', floor: 3, popularity: 0, portrait: '', size: '',
    stats: { strength: 4, intelligence: 4, constitution: 4, dexterity: 4, charisma: 4 },
    unenhancedStats: { strength: 4, intelligence: 4, constitution: 4, dexterity: 4, charisma: 4 },
    move: 20, step: 10, armor: 0, drBuffs: 0, dr: 0, evadeBonus: 0, evadeBuffs: '',
    mana: 0, maxMana: 4, favor: 1, status: '', health: 10,
    inventory: '', inventoryItems: [], notes: '', pastTrauma: '', looseEnds: '', regrets: '',
    skills: [{ name: 'Unarmed Combat', stat: 'Strength', rank: 3, checkType: 'Attack', notes: 'Bludgeoning', trained: true }],
    attacks: [], externalBuffs: ['', '', ''], hotlist: Array(10).fill(''),
    gear: { head: '', torso: '', arms: '', hands: '', legs: '', feet: '', accessories: '' },
    racialAbilities: '', classAbilities: '', sponsors: ['', '', ''],
    pet: {
      name: '', health: 10, strength: 0, intelligence: 0, constitution: 0, dexterity: 0,
      charisma: 0, level: 1, dr: 0, evade: 10, move: 20, size: '',
      attacks: [{ name: '', details: '' }, { name: '', details: '' }], special: ''
    },
    mount: { name: '', health: 10, size: '', occupants: '', move: 20, dr: 0, accessories: '' },
    importantKills: '', personalSpace: { tier: '', size: '', amenities: '' }, clubs: '', deity: ''
  });
  const freshState = () => ({ campaign: 'New Crawl', floor: 3, clock: '', character: freshCharacter(), posts: [] });
  let state = loadState();
  let backendReady = false;
  let staticHosting = false;
  let browserStorageAvailable = true;
  let hasUnsavedChanges = false;
  let saveVersion = 0;
  let saveTimer;
  let saveQueue = Promise.resolve();

  function loadState() {
    return loadStateFrom(storageKey);
  }

  function loadStateFrom(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      return normalizeState(saved);
    } catch (_) { return freshState(); }
  }

  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const recordOrEmpty = value => isRecord(value) ? value : {};

  function normalizeState(saved) {
    const base = freshState();
    if (!isRecord(saved)) return base;
    const savedCharacter = recordOrEmpty(saved.character);
    const rowsOr = (value, fallback) => Array.isArray(value) ? value : fallback;
    const character = {
      ...base.character,
      ...savedCharacter,
      stats: { ...base.character.stats, ...recordOrEmpty(savedCharacter.stats) },
      unenhancedStats: { ...base.character.unenhancedStats, ...recordOrEmpty(savedCharacter.unenhancedStats) },
      skills: rowsOr(savedCharacter.skills, base.character.skills).map(skill => ({
        name: '', stat: 'None', rank: 0, checkType: 'Utility', notes: '', trained: false,
        ...recordOrEmpty(skill)
      })),
      attacks: rowsOr(savedCharacter.attacks, base.character.attacks).map(attack => ({
        name: '', toHit: '', damage: '', effects: '', ...recordOrEmpty(attack)
      })),
      inventoryItems: (Array.isArray(savedCharacter.inventoryItems)
        ? savedCharacter.inventoryItems
        : String(savedCharacter.inventory || '').split('\n').filter(Boolean).map(item => ({ item, quantity: 1, notes: '' }))
      ).map(item => ({ item: '', quantity: 1, notes: '', ...recordOrEmpty(item) })),
      externalBuffs: Array.isArray(savedCharacter.externalBuffs)
        ? [...savedCharacter.externalBuffs.map(value => typeof value === 'string' ? value : ''), '', '', ''].slice(0, 3)
        : base.character.externalBuffs,
      hotlist: Array.isArray(savedCharacter.hotlist)
        ? [...savedCharacter.hotlist.map(value => typeof value === 'string' ? value : ''), ...Array(10).fill('')].slice(0, 10)
        : base.character.hotlist,
      gear: { ...base.character.gear, ...recordOrEmpty(savedCharacter.gear) },
      sponsors: Array.isArray(savedCharacter.sponsors)
        ? [...savedCharacter.sponsors.map(value => typeof value === 'string' ? value : ''), '', '', ''].slice(0, 3)
        : base.character.sponsors,
      pet: {
        ...base.character.pet,
        ...recordOrEmpty(savedCharacter.pet),
        attacks: [
          ...(Array.isArray(savedCharacter.pet?.attacks) ? savedCharacter.pet.attacks : []),
          ...base.character.pet.attacks
        ].slice(0, 2).map(attack => ({ name: '', details: '', ...recordOrEmpty(attack) }))
      },
      mount: { ...base.character.mount, ...recordOrEmpty(savedCharacter.mount) },
      personalSpace: { ...base.character.personalSpace, ...recordOrEmpty(savedCharacter.personalSpace) }
    };
    if (savedCharacter.armor === undefined && savedCharacter.dr !== undefined) character.armor = savedCharacter.dr;
    return {
      ...base,
      ...saved,
      character,
      posts: rowsOr(saved.posts, base.posts).map(post => ({
        author: '', type: '', text: '', time: '', ...recordOrEmpty(post)
      }))
    };
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      localStorage.setItem(`${accountPendingKey}${storageKey.slice(accountCampaignKey.length)}`, 'true');
    } catch (_) {
      browserStorageAvailable = false;
    }
    saveVersion++;
    hasUnsavedChanges = true;
    $('#saveStatus').textContent = !browserStorageAvailable
      ? 'Browser storage unavailable'
      : (backendReady ? 'Saving…' : (staticHosting ? 'Saved in this browser' : 'Saving locally…'));
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistState, 250);
  }

  function persistState() {
    if (!backendReady || !hasUnsavedChanges) return;
    const version = saveVersion;
    const snapshot = JSON.stringify(state);
    saveQueue = saveQueue.catch(() => {}).then(async () => {
      const response = await fetch('/api/campaign', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(accountTokenKey)}` },
        body: snapshot
      });
      if (!response.ok) throw new Error(`Save failed: ${response.status}`);
      await response.json();
      if (version === saveVersion) {
        hasUnsavedChanges = false;
        try {
          localStorage.removeItem(`${accountPendingKey}${storageKey.slice(accountCampaignKey.length)}`);
        } catch (_) {
          browserStorageAvailable = false;
        }
        $('#saveStatus').textContent = 'Saved to server';
      }
    }).catch(() => {
      if (version === saveVersion) $('#saveStatus').textContent = 'Server save failed';
    });
  }

  async function connectToBackend() {
    if (staticHosting) {
      backendReady = false;
      $('#saveStatus').textContent = 'Saved in this browser · export for backup';
      return;
    }
    const startingVersion = saveVersion;
    try {
      const response = await fetch('/api/campaign', {
        headers: { Authorization: `Bearer ${localStorage.getItem(accountTokenKey)}` }
      });
      if (!response.ok) throw new Error(`Load failed: ${response.status}`);
      const result = await response.json();
      backendReady = true;
      const accountId = storageKey.slice(accountCampaignKey.length);
      const localChangesPending = localStorage.getItem(`${accountPendingKey}${accountId}`) === 'true';
      if (result?.campaign && saveVersion === startingVersion && !localChangesPending) {
        state = normalizeState(result.campaign);
        fillForm();
        $('#saveStatus').textContent = 'Connected';
      } else {
        hasUnsavedChanges = true;
        persistState();
      }
    } catch (_) {
      backendReady = false;
      staticHosting = true;
      $('#saveStatus').textContent = 'Server unavailable — saved in this browser';
    }
  }

  function showAccountGate() {
    $('#accountGate').hidden = false;
    $('#siteHeader').hidden = true;
    $('#siteApp').hidden = true;
    $('#accountUsername').focus();
  }

  async function activateAccount(account, token, migrateLegacy = false) {
    if (token) localStorage.setItem(accountTokenKey, token);
    else localStorage.removeItem(accountTokenKey);
    localStorage.setItem(accountInfoKey, JSON.stringify({ id: account.id, username: account.username }));
    storageKey = `${accountCampaignKey}${account.id}`;
    const savedAccountState = localStorage.getItem(storageKey);
    if (savedAccountState) {
      state = loadStateFrom(storageKey);
    } else if (migrateLegacy && !localStorage.getItem('dcc-legacy-account-migrated')) {
      localStorage.setItem(storageKey, JSON.stringify(state));
      localStorage.setItem('dcc-legacy-account-migrated', 'true');
    } else {
      state = freshState();
    }

    backendReady = false;
    hasUnsavedChanges = false;
    saveVersion = 0;
    $('#accountGate').hidden = true;
    $('#siteHeader').hidden = false;
    $('#siteApp').hidden = false;
    $('#accountName').textContent = `@${account.username}`;
    fillForm();
    await connectToBackend();
  }

  async function startApplication() {
    if (typeof location !== 'undefined' && location.hostname.endsWith('.github.io')) {
      staticHosting = true;
    }
    const token = localStorage.getItem(accountTokenKey);
    if (token && !staticHosting) {
      try {
        const response = await fetch('/api/account', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (response.ok) {
          await activateAccount(await response.json(), token);
          return;
        }
        staticHosting = response.status === 404 || response.status === 405;
        $('#accountStatus').textContent = 'Could not verify your account with the server. Your browser copy is still available.';
      } catch (_) {
        staticHosting = true;
        $('#accountStatus').textContent = 'Could not reach the server. Your browser copy is still available.';
      }
      try {
        const account = JSON.parse(localStorage.getItem(accountInfoKey) || 'null');
        if (account && Number.isInteger(account.id) && typeof account.username === 'string') {
          await activateAccount(account, token);
          $('#saveStatus').textContent = 'Offline — browser copy loaded';
          return;
        }
      } catch (_) {
        $('#accountStatus').textContent = 'Saved account information is unavailable. Create an account to continue.';
      }
    }
    if (!token || staticHosting) {
      try {
        const account = JSON.parse(localStorage.getItem(accountInfoKey) || 'null');
        if (account && Number.isInteger(account.id) && typeof account.username === 'string') {
          await activateAccount(account, token);
          $('#saveStatus').textContent = 'Saved in this browser · export for backup';
          return;
        }
        if (typeof account?.id === 'string' && account.id.startsWith('local-') && typeof account.username === 'string') {
          staticHosting = true;
          await activateAccount(account, null);
          $('#saveStatus').textContent = 'Saved in this browser · export for backup';
          return;
        }
      } catch (_) {
        $('#accountStatus').textContent = 'Saved account information is unavailable. Create an account to continue.';
      }
    }
    showAccountGate();
  }

  async function activateLocalAccount(username) {
    staticHosting = true;
    const accountId = `local-${encodeURIComponent(username.toLowerCase())}`;
    await activateAccount({ id: accountId, username }, null, true);
    $('#saveStatus').textContent = 'Saved in this browser · export for backup';
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function modifier(score) {
    const n = Math.max(0, Number(score) || 0);
    if (n <= 2) return 1;
    if (n <= 5) return 2;
    if (n <= 9) return 3;
    if (n <= 19) return 4;
    if (n <= 49) return 5;
    if (n <= 99) return 6;
    if (n <= 149) return 7;
    if (n <= 199) return 8;
    if (n <= 299) return 9;
    return 10;
  }

  function renderStats() {
    $('#statGrid').innerHTML = statNames.map((name, i) => {
      const key = statKeys[i];
      return `<div class="stat-card"><strong>${name}</strong><label>Enhanced<input type="number" min="0" data-stat="${key}" value="${Number(state.character.stats[key]) || 0}"></label><label>Unenhanced<input type="number" min="0" data-unenhanced-stat="${key}" value="${Number(state.character.unenhancedStats[key]) || 0}"></label><span class="stat-mod">Modifier: +${modifier(state.character.stats[key])}</span></div>`;
    }).join('');
  }

  function fillForm() {
    $('#campaignName').value = state.campaign || 'New Crawl';
    $('#sessionFloor').value = String(state.floor || 3);
    $('#floorClock').value = state.clock || '';
    $$('[data-char]').forEach(input => {
      const value = state.character[input.dataset.char];
      if (value !== undefined) input.value = value;
    });
    $$('[data-group]').forEach(input => {
      const value = state.character[input.dataset.group]?.[input.dataset.field];
      if (value !== undefined) input.value = value;
    });
    $$('[data-array]').forEach(input => {
      input.value = state.character[input.dataset.array]?.[Number(input.dataset.index)] || '';
    });
    renderStats();
    renderSkills();
    renderAttacks();
    renderInventory();
    renderHotlist();
    renderExternalBuffs();
    renderHealthTracks();
    renderPetAttacks();
    renderPosts();
    updateSummary();
  }

  function updateSummary() {
    const c = state.character;
    const floor = Number(c.floor || state.floor || 1);
    $('#campaignHeading').textContent = state.campaign || 'New Crawl';
    $('#floorTag').textContent = `FLOOR ${floor}`;
    $('#summaryName').textContent = c.name || 'New Crawler';
    $('#summaryRaceClass').textContent = [c.race || 'Unselected', c.class || 'Unselected'].join(' · ');
    $('#summaryLevel').textContent = c.level || 1;
    $('#summaryFloor').textContent = floor;
    $('#summaryFavor').textContent = c.favor || 0;
    $('#summaryMove').textContent = `${c.move || 0} ft`;
    const evade = 10 + modifier(c.stats.dexterity) + floor + (Number(c.evadeBonus) || 0);
    const damageResistance = (Number(c.armor) || 0) + (Number(c.drBuffs) || 0);
    $('#summaryEvade').textContent = evade;
    $('#summaryDR').textContent = damageResistance;
    $('#evadeTotal').textContent = evade;
    $('#drTotal').textContent = damageResistance;
    const health = Math.max(0, Math.min(10, Number(c.health) || 0));
    $('#healthBar').innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="health-slot${i >= health ? ' lost' : ''}" aria-label="${i < health ? 'Remaining' : 'Lost'} slot ${i + 1}"></span>`).join('');
    $('#healthText').textContent = `${health * 10}%`;
    const maxMana = Math.max(0, Number(c.maxMana) || 0);
    $('#manaText').textContent = `${Math.min(Number(c.mana) || 0, maxMana)} / ${maxMana}`;
    $('#manaBar').style.width = `${maxMana ? Math.min(100, (Number(c.mana) || 0) / maxMana * 100) : 0}%`;
    $('#favorAvailable').textContent = `AI Favor: ${Number(c.favor) || 0}`;
    $('#avatar').textContent = (c.name || '?').trim().slice(0, 1).toUpperCase();
    $('#characterHint').textContent = c.name ? `Posting as ${c.name}.` : 'Post your next move to the table.';
    const portrait = $('#portraitPreview');
    if (c.portrait) {
      portrait.src = c.portrait;
      portrait.hidden = false;
    } else {
      portrait.removeAttribute('src');
      portrait.hidden = true;
    }
  }

  function renderSkills() {
    $('#skillRows').innerHTML = state.character.skills.map((skill, index) => `<tr><td><input aria-label="Skill name" data-skill="name" data-index="${index}" value="${escapeHTML(skill.name)}"></td><td><input aria-label="Skill rank" data-skill="rank" data-index="${index}" type="number" min="0" max="20" value="${Number(skill.rank) || 0}"></td><td><select aria-label="Skill stat and modifier" data-skill="stat" data-index="${index}">${['Strength','Intelligence','Constitution','Dexterity','Charisma','None'].map(s => `<option${skill.stat === s ? ' selected' : ''}>${s}</option>`).join('')}</select></td><td><select aria-label="Skill check type" data-skill="checkType" data-index="${index}">${['Attack','Utility','Passive','Spell'].map(s => `<option${skill.checkType === s ? ' selected' : ''}>${s}</option>`).join('')}</select></td><td><input aria-label="Skill notes and upgrades" data-skill="notes" data-index="${index}" value="${escapeHTML(skill.notes)}"></td><td><input aria-label="Trained" data-skill="trained" data-index="${index}" type="checkbox"${skill.trained ? ' checked' : ''}></td><td><button class="delete-skill" type="button" data-remove-skill="${index}" aria-label="Remove skill">×</button></td></tr>`).join('');
  }

  function renderAttacks() {
    $('#attackRows').innerHTML = state.character.attacks.map((attack, index) => `<tr><td><input aria-label="Attack name" data-row="attacks" data-index="${index}" data-field="name" value="${escapeHTML(attack.name)}"></td><td><input aria-label="Attack to hit" data-row="attacks" data-index="${index}" data-field="toHit" value="${escapeHTML(attack.toHit)}"></td><td><input aria-label="Attack damage" data-row="attacks" data-index="${index}" data-field="damage" value="${escapeHTML(attack.damage)}"></td><td><input aria-label="Attack effects" data-row="attacks" data-index="${index}" data-field="effects" value="${escapeHTML(attack.effects)}"></td><td><button type="button" data-remove-row="attacks" data-index="${index}" aria-label="Remove attack">×</button></td></tr>`).join('');
  }

  function renderInventory() {
    $('#inventoryRows').innerHTML = state.character.inventoryItems.map((item, index) => `<tr><td><input aria-label="Inventory item" data-row="inventoryItems" data-index="${index}" data-field="item" value="${escapeHTML(item.item)}"></td><td><input aria-label="Inventory quantity" data-row="inventoryItems" data-index="${index}" data-field="quantity" type="number" min="0" value="${Number(item.quantity) || 0}"></td><td><input aria-label="Inventory notes" data-row="inventoryItems" data-index="${index}" data-field="notes" value="${escapeHTML(item.notes)}"></td><td><button type="button" data-remove-row="inventoryItems" data-index="${index}" aria-label="Remove item">×</button></td></tr>`).join('');
  }

  function renderHotlist() {
    $('#hotlistFields').innerHTML = state.character.hotlist.map((item, index) => `<label>${index + 1}<input aria-label="Hotlist slot ${index + 1}" data-array="hotlist" data-index="${index}" value="${escapeHTML(item)}"></label>`).join('');
  }

  function renderExternalBuffs() {
    $('#externalBuffFields').innerHTML = state.character.externalBuffs.map((buff, index) => `<div><label for="externalBuff${index + 1}">${index + 1}</label><input id="externalBuff${index + 1}" data-array="externalBuffs" data-index="${index}" value="${escapeHTML(buff)}"></div>`).join('');
  }

  function renderHealthTrack(containerId, groupName) {
    const current = Math.max(0, Math.min(10, Number(state.character[groupName].health) || 0));
    $(containerId).innerHTML = Array.from({ length: 10 }, (_, i) => `<button type="button" class="percent-slot${i < current ? ' filled' : ''}" data-health-track="${groupName}" data-health-value="${i + 1}" aria-pressed="${i < current}">${(i + 1) * 10}%</button>`).join('');
  }

  function renderHealthTracks() {
    renderHealthTrack('#petHealthTrack', 'pet');
    renderHealthTrack('#mountHealthTrack', 'mount');
  }

  function renderPetAttacks() {
    $('#petAttacks').innerHTML = state.character.pet.attacks.map((attack, index) => `<div><label for="petAttack${index + 1}">Attack ${index + 1}</label><input id="petAttack${index + 1}" data-pet-attack="${index}" data-field="name" value="${escapeHTML(attack.name)}"><label for="petAttackDetails${index + 1}">Details</label><input id="petAttackDetails${index + 1}" data-pet-attack="${index}" data-field="details" value="${escapeHTML(attack.details)}"></div>`).join('');
  }

  function renderPosts() {
    const feed = $('#postFeed');
    if (!state.posts.length) feed.innerHTML = '<div class="empty-feed">No posts yet. Set the scene and make the first move.</div>';
    else feed.innerHTML = state.posts.map((post, i) => `<article class="post-card"><div class="post-meta"><span><span class="post-author">${escapeHTML(post.author)}</span> · ${escapeHTML(post.type)}</span><span>${escapeHTML(post.time)} <button class="delete-post" type="button" data-remove-post="${i}">Delete</button></span></div><div class="post-copy">${escapeHTML(post.text)}</div></article>`).join('');
    $('#postCount').textContent = `${state.posts.length} ${state.posts.length === 1 ? 'post' : 'posts'}`;
    feed.scrollTop = feed.scrollHeight;
  }

  function renderRules(query = '') {
    const q = query.trim().toLowerCase();
    const matches = rules.filter(([title, source, body]) => `${title} ${source} ${body}`.toLowerCase().includes(q));
    $('#rulesCount').textContent = `Showing ${matches.length} of ${rules.length} quick references`;
    $('#rulesList').innerHTML = matches.map(([title, source, body]) => `<article class="window rule-card"><div class="title-bar"><div class="title-bar-text">${escapeHTML(title)}</div></div><div class="window-body"><p class="rule-meta">${escapeHTML(source)}</p><p>${escapeHTML(body)}</p></div></article>`).join('') || '<div class="window"><div class="window-body">No matching rules. Try a broader search.</div></div>';
  }

  function postSystem(text, type = 'System') {
    state.posts.push({ author: 'System', type, text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    save(); renderPosts();
  }

  function rollCheck(event) {
    event.preventDefault();
    const name = $('#checkName').value.trim() || 'Check';
    const difficulty = Number($('#checkDifficulty').value) || 0;
    const stat = Number($('#checkStat').value) || 0;
    const rank = Number($('#checkRank').value) || 0;
    const advantage = $('#advantage').checked;
    const disadvantage = $('#disadvantage').checked;
    const favored = advantage !== disadvantage;
    const rolls = favored ? [1 + Math.floor(Math.random() * 20), 1 + Math.floor(Math.random() * 20)] : [1 + Math.floor(Math.random() * 20)];
    const chosen = favored ? (advantage ? Math.max(...rolls) : Math.min(...rolls)) : rolls[0];
    let die = chosen;
    let rerollText = '';
    if ($('#spendFavor').checked && Number(state.character.favor) > 0 && chosen !== 1) {
      state.character.favor = Number(state.character.favor) - 1;
      die = 1 + Math.floor(Math.random() * 20);
      rerollText = ` · AI Favor reroll: ${die}`;
      $('#spendFavor').checked = false;
    }
    const total = die + stat + rank;
    let degree;
    if (die === 20) degree = 'Critical Hit';
    else if (die === 1) degree = 'Critical Fail';
    else if (total >= difficulty + 10) degree = 'Amazing Success';
    else if (total >= difficulty) degree = 'Success';
    else if (total <= difficulty - 10) degree = 'Major Fail';
    else if (total <= difficulty - 3) degree = 'Standard Fail';
    else degree = 'Near Miss';
    const success = total >= difficulty || die === 20;
    const result = $('#rollResult');
    result.className = `roll-result ${success ? 'success' : 'failure'}`;
    result.textContent = `${name}: rolled ${rolls.join(' and ')}${rerollText}; total ${total} vs. difficulty ${difficulty}. ${degree}.`;
    save(); updateSummary();
    if ($('#postRoll').checked) postSystem(result.textContent, 'Roll result');
  }

  function changeHealth(amount) {
    state.character.health = Math.max(0, Math.min(10, (Number(state.character.health) || 0) + amount));
    save(); fillForm();
  }

  function exportCampaign() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'dungeon-crawl-campaign.json'; link.click();
    URL.revokeObjectURL(url);
  }

  function importCampaign(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!imported || typeof imported !== 'object') throw new Error('Invalid file');
        state = normalizeState(imported);
        save(); fillForm(); $('#saveStatus').textContent = 'Imported';
      } catch (_) { $('#saveStatus').textContent = 'Import failed'; }
      $('#importFile').value = '';
    };
    reader.readAsText(file);
  }

  function showView(id) {
    $$('.view').forEach(view => view.classList.toggle('active-view', view.id === id));
    $$('.nav-button').forEach(button => button.classList.toggle('active', button.dataset.view === id));
  }

  document.addEventListener('click', event => {
    const nav = event.target.closest('[data-view]');
    if (nav) showView(nav.dataset.view);
    const goto = event.target.closest('[data-goto]');
    if (goto) showView(goto.dataset.goto);
    const removeSkill = event.target.closest('[data-remove-skill]');
    if (removeSkill) { state.character.skills.splice(Number(removeSkill.dataset.removeSkill), 1); save(); renderSkills(); }
    const removePost = event.target.closest('[data-remove-post]');
    if (removePost) { state.posts.splice(Number(removePost.dataset.removePost), 1); save(); renderPosts(); }
    const addRow = event.target.closest('[data-add-row]');
    if (addRow) {
      const defaults = {
        attacks: { name: '', toHit: '', damage: '', effects: '' },
        inventoryItems: { item: '', quantity: 1, notes: '' }
      };
      state.character[addRow.dataset.addRow].push(defaults[addRow.dataset.addRow]);
      save();
      if (addRow.dataset.addRow === 'attacks') renderAttacks();
      else renderInventory();
    }
    const removeRow = event.target.closest('[data-remove-row]');
    if (removeRow) {
      state.character[removeRow.dataset.removeRow].splice(Number(removeRow.dataset.index), 1);
      save();
      if (removeRow.dataset.removeRow === 'attacks') renderAttacks();
      else renderInventory();
    }
    const healthTrack = event.target.closest('[data-health-track]');
    if (healthTrack) {
      const target = Number(healthTrack.dataset.healthValue);
      const current = Number(state.character[healthTrack.dataset.healthTrack].health) || 0;
      state.character[healthTrack.dataset.healthTrack].health = current >= target ? target - 1 : target;
      save();
      renderHealthTracks();
    }
  });

  $('#characterForm').addEventListener('input', event => {
    const el = event.target;
    if (el.dataset.char) state.character[el.dataset.char] = el.type === 'number' ? Number(el.value) : el.value;
    if (el.dataset.stat) state.character.stats[el.dataset.stat] = Number(el.value) || 0;
    if (el.dataset.unenhancedStat) state.character.unenhancedStats[el.dataset.unenhancedStat] = Number(el.value) || 0;
    if (el.dataset.group) {
      if (el.dataset.group === 'gear' && el.dataset.field === 'accessories') {
        const accessories = el.value.split('\n').filter(item => item.trim());
        el.setCustomValidity(accessories.length > 10 ? 'Maximum 10 accessories, one per line.' : '');
        if (accessories.length > 10) {
          el.reportValidity();
          return;
        }
      }
      const value = el.type === 'number' ? Number(el.value) : el.value;
      state.character[el.dataset.group][el.dataset.field] = value;
    }
    if (el.dataset.array) state.character[el.dataset.array][Number(el.dataset.index)] = el.value;
    if (el.dataset.skill) {
      state.character.skills[Number(el.dataset.index)][el.dataset.skill] = el.type === 'checkbox'
        ? el.checked
        : (el.type === 'number' ? Number(el.value) : el.value);
    }
    if (el.dataset.row) {
      const row = state.character[el.dataset.row][Number(el.dataset.index)];
      row[el.dataset.field] = el.type === 'number' ? Number(el.value) : el.value;
    }
    if (el.dataset.petAttack !== undefined) {
      state.character.pet.attacks[Number(el.dataset.petAttack)][el.dataset.field] = el.value;
    }
    save(); updateSummary();
    if (el.dataset.stat || el.dataset.unenhancedStat) {
      const key = el.dataset.stat || el.dataset.unenhancedStat;
      const index = statKeys.indexOf(key);
      $('.stat-mod', $$('.stat-card')[index]).textContent = `Modifier: +${modifier(state.character.stats[key])}`;
    }
  });

  $('#campaignName').addEventListener('input', () => { state.campaign = $('#campaignName').value; save(); updateSummary(); });
  $('#sessionFloor').addEventListener('change', () => { state.floor = Number($('#sessionFloor').value); state.character.floor = state.floor; save(); updateSummary(); });
  $('#floorClock').addEventListener('input', () => { state.clock = $('#floorClock').value; save(); });
  $('#addSkill').addEventListener('click', () => { state.character.skills.push({ name: '', stat: 'None', rank: 1, checkType: 'Utility', notes: '', trained: false }); save(); renderSkills(); });
  $('#addAttack').addEventListener('click', () => {
    state.character.attacks.push({ name: '', toHit: '', damage: '', effects: '' });
    save(); renderAttacks();
  });
  $('#addInventoryItem').addEventListener('click', () => {
    state.character.inventoryItems.push({ item: '', quantity: 1, notes: '' });
    save(); renderInventory();
  });
  $('#accountForm').addEventListener('submit', async event => {
    event.preventDefault();
    const username = $('#accountUsername').value.trim();
    $('#accountStatus').textContent = 'Creating your account…';
    if (staticHosting) {
      try {
        await activateLocalAccount(username);
      } catch (_) {
        $('#accountStatus').textContent = 'Account could not be saved in this browser. Enable browser storage and try again.';
      }
      return;
    }
    try {
      const response = await fetch('/api/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });
      if (response.status === 404 || response.status === 405) {
        await activateLocalAccount(username);
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        $('#accountStatus').textContent = result.error || 'Account creation failed.';
        return;
      }
      await activateAccount(result, result.token, result.id === 1);
    } catch (_) {
      try {
        await activateLocalAccount(username);
      } catch (_) {
        $('#accountStatus').textContent = 'Account could not be saved in this browser. Enable browser storage and try again.';
      }
    }
  });
  $('#postForm').addEventListener('submit', event => {
    event.preventDefault();
    const author = $('#postAuthor').value.trim() || state.character.name || 'Crawler';
    state.posts.push({ author, type: $('#postType').value, text: $('#postText').value.trim(), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    $('#postText').value = ''; save(); renderPosts();
  });
  $('#checkForm').addEventListener('submit', rollCheck);
  $('#rulesSearch').addEventListener('input', () => renderRules($('#rulesSearch').value));
  $('#restButton').addEventListener('click', () => { changeHealth(5); state.character.mana = Math.min(Number(state.character.maxMana) || 0, (Number(state.character.mana) || 0) + Math.floor((Number(state.character.maxMana) || 0) / 2)); save(); fillForm(); postSystem(`${state.character.name || 'Crawler'} completed a short rest.`); });
  $('#longRestButton').addEventListener('click', () => { state.character.health = 10; state.character.mana = Number(state.character.maxMana) || 0; save(); fillForm(); postSystem(`${state.character.name || 'Crawler'} completed a long rest.`); });
  $('#spendFavorButton').addEventListener('click', () => { if (Number(state.character.favor) > 0) { state.character.favor--; save(); fillForm(); postSystem(`${state.character.name || 'Crawler'} spent 1 AI Favor for an extra non-Attack Action.`); } });
  $('#healButton').addEventListener('click', () => { if (Number(state.character.mana) >= 2 && Number(state.character.health) < 10) { state.character.mana -= 2; state.character.health = Math.min(10, Number(state.character.health) + 2); save(); fillForm(); postSystem(`${state.character.name || 'Crawler'} cast Heal: restored up to 2 Health Bar slots for 2 Mana.`); } });
  $('#clearPosts').addEventListener('click', () => { if (state.posts.length && confirm('Clear all session posts?')) { state.posts = []; save(); renderPosts(); } });
  $('#resetCharacter').addEventListener('click', () => { if (confirm('Reset this character sheet?')) { state.character = freshCharacter(); save(); fillForm(); } });
  $('#exportButton').addEventListener('click', exportCampaign);
  $('#importFile').addEventListener('change', event => importCampaign(event.target.files[0]));

  renderRules();
  startApplication();
})();
