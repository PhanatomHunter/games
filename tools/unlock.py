"""Small, explicit local-gameplay changes; no platform/account changes."""

def apply_unlocks(original):
    patches = [
        (
'''      if (!Ri[t]?.[e])
        return false;
      if (e < 4 || i.extra[t].includes(e))
        return true;
      let { course: n, level: s } = Gu(t, e);
      return i.medals[n.id] >= s;''',
'''      // Standalone unlocked edition: every existing cosmetic is selectable.
      return !!Ri[t]?.[e];'''
        ),
        ('if (n === "choose" && this.pageMode !== "season")', 'if (n === "choose")'),
        ('y = a && !b, _ = a ? m < n.round ? mn("check") : mn("lock") : n.data.medals[v] ? Rl(n.data.medals[v]) : ""',
         'y = false, _ = n.data.medals[v] ? Rl(n.data.medals[v]) : ""'),
        ('a ? "Earn bronze to advance"', 'a ? "All rounds unlocked"'),
        ('c = a && n.round === en.length', 'c = false'),
        ('O1(t, n.round, c)', 'O1(t, a ? en.indexOf(e) : n.round, c)'),
        ('this.launch(r.track, this.pageMode);', 'this.launch(r.track, this.pageMode, this.pageMode === "season" ? { round: en.indexOf(this.choice) } : {});'),
        ('return \'<div id="early" class="progress" hidden><i></i></div>\' + Al("Time trial',
         'return \'<div id="early" class="progress" hidden><i></i></div>\' + Al("All content unlocked") + Al("Time trial'),
    ]
    for before, after in patches:
        count = original.count(before)
        if count != 1:
            raise ValueError('Expected one patch target, got {}: {}'.format(count, before[:80]))
        original = original.replace(before, after, 1)
    return original
