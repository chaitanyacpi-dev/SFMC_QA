/**
 * Prints which locators healed (see utils/healing.js), so that they get repaired, and the result of HEAL=audit.
 * Prints nothing when every primary locator worked.
 */
class HealingReporter {
  constructor() {
    this.healed = new Map();
    this.audit = new Map();
  }

  printsToStdio() {
    return false;
  }

  onTestEnd(test, result) {
    const id = test.title.match(/\bTC_[A-Z]+_\d{3}\b/)?.[0] ?? test.title;
    for (const { type, description } of result.annotations) {
      const map = { healed: this.healed, 'heal-audit': this.audit }[type];
      if (!map) continue;
      if (!map.has(description)) map.set(description, new Set());
      map.get(description).add(id);
    }
  }

  onEnd() {
    if (this.healed.size) {
      console.log(`\nSelf-healing: ${this.healed.size} locator(s) healed. Repair their primary in pages/:`);
      for (const [text, ids] of this.healed) console.log(`  ${text}  [${[...ids].join(', ')}]`);
    }
    if (this.audit.size) {
      const bad = [...this.audit].filter(([text]) => text.startsWith('BAD '));
      console.log(`\nFallback audit: ${this.audit.size - bad.length} of ${this.audit.size} fallbacks find the same element as their primary.`);
      for (const [text, ids] of bad) console.log(`  ${text}  [${[...ids].join(', ')}]`);
    }
  }
}

module.exports = HealingReporter;
