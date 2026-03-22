import { ArrayMap } from "../maps";

/**
 * Inline style representation of an email Element
 */
export class StyleInfo extends Map {
    getPropertyValue(propertyName) {
        return this.get(propertyName)?.value ?? "";
    }
    getPropertyPriority(propertyName) {
        return this.get(propertyName)?.priority ?? "";
    }
    // The sequence of a propertyInfo determines the order
    // of a property in the inline style string (lower = before)
    getPropertySequence(propertyName) {
        return this.get(propertyName)?.sequence ?? 0;
    }
    setProperty(propertyName, value, priority = "", sequence = 0) {
        this.set(propertyName, {
            value,
            priority,
            sequence,
        });
    }
    /**
     * merge the provided styleInfo assuming the provided
     * properties take precedence at equal sequence and importance
     *
     * @param {StyleInfo} styleInfo
     * @param {number} [sequence]
     */
    merge(styleInfo, sequence) {
        for (const [propertyName, propertyInfo] of styleInfo.entries()) {
            const thisPriority = this.getPropertyPriority(propertyName);
            const thisSequence = this.getPropertySequence(propertyName);
            const priority = styleInfo.getPropertyPriority(propertyName);
            sequence =
                sequence !== undefined ? sequence : styleInfo.getPropertySequence(propertyName);
            if (
                (priority && !thisPriority) ||
                (priority === thisPriority && sequence >= thisSequence)
            ) {
                propertyInfo.sequence = sequence;
                this.set(propertyName, propertyInfo);
            }
        }
    }
    /**
     * Return a new StyleInfo instance where properties are sorted by sequence.
     *
     * Sort styleInfo entries by sequence, so that style properties from
     * rules with higher specificity come at the end. This is necessary
     * because e.g. a longhand property with higher specificity should
     * overwrite what a shorthand property with lower specificity defines.
     * Example: in the final inline style, border-radius with sequence 1
     * should be written BEFORE border-top-left-radius with sequence 2.
     *
     * @returns {StyleInfo}
     */
    toSorted() {
        const styleInfoEntries = [...this.entries()];
        styleInfoEntries.sort(
            ([, propertyInfoA], [, propertyInfoB]) =>
                propertyInfoA.sequence - propertyInfoB.sequence
        );
        return new StyleInfo(styleInfoEntries);
    }
    applyOnElement(element) {
        if (element?.nodeType !== Node.ELEMENT_NODE) {
            return;
        }
        for (const propertyName of this.keys()) {
            element.style.setProperty(
                propertyName,
                this.getPropertyValue(propertyName),
                this.getPropertyPriority(propertyName)
            );
        }
    }
}

export class ComputedStyle {
    constructor(computedStyleProxy) {
        this.computedStyleProxy = computedStyleProxy;
    }
    getPropertyValue(propertyName) {
        return this.computedStyleProxy[propertyName];
    }
    getPropertyPriority() {
        return "";
    }
}

/**
 * Rules storage to evaluate a Map content (key/value pairs)
 *
 * Precedence of rule checks:
 * - blocked             (no? continue | yes? fail)
 * - predicate violation (no? continue | yes? fail)
 * - allowed             (no? continue | yes? pass)
 * - defaultAllowed      (no? fail     | yes? pass)
 *
 * During processData, key/value pairs can either trigger a:
 * - pass if matching rules requirements are met
 * - fail if a matching rule requirements are not met
 * - miss if they are absent and required
 * - fail if they are blocked, present and required
 *   (blocked has precedence since required is a type of allowed rules)
 */
export class Rules {
    allowed = new Set();
    allowedMatcherKeys = new Set();
    blocked = new Set();
    blockedMatcherKeys = new Set();
    required = new Set();
    matchers = new Map();
    violationPredicates = new ArrayMap();
    constructor({ defaultAllowed = false } = {}) {
        // By default, a key that is not explicitly allowed will trigger
        // a fail
        this.defaultAllowed = defaultAllowed;
    }
    allow(key, required = false) {
        const { matcherKey, isExact } = this.getMatcher(key);
        if (isExact) {
            this.allowed.add(key);
            if (required) {
                this.required.add(key);
            }
        } else {
            this.allowedMatcherKeys.add(matcherKey);
        }
    }
    allowConditionally(key, violationPredicates, required = false) {
        this.allow(key, required);
        if (violationPredicates) {
            const { matcherKey } = this.getMatcher(key);
            this.violationPredicates.concat(violationPredicates, matcherKey);
        }
    }
    block(key) {
        const { matcherKey, isExact } = this.getMatcher(key);
        if (isExact) {
            this.blocked.add(key);
        } else {
            this.blockedMatcherKeys.add(matcherKey);
        }
    }
    hasAllowedRule(key, required = false) {
        const { matcherKey, isExact } = this.getMatcher(key);
        if (!isExact) {
            return this.allowedMatcherKeys.has(matcherKey);
        }
        if (required) {
            return this.required.has(key);
        }
        return this.allowed.has(key);
    }
    hasBlockedRule(key) {
        const { matcherKey, isExact } = this.getMatcher(key);
        if (isExact) {
            return this.blocked.has(key);
        }
        return this.blockedMatcherKeys.has(matcherKey);
    }
    /**
     * A rule passes the check if
     * - no violation predicate returned true
     * or
     * - at least one violation predicate returned false (bypass)
     *
     * @param {Array} matcherKeys
     * @param  {...any} args
     * @returns {boolean}
     */
    checkRule(matcherKeys, ...args) {
        const violationPredicates = matcherKeys
            .map((matcherKey) => this.violationPredicates.get(matcherKey))
            .flat();
        const results = violationPredicates
            .map((predicate) => predicate(...args))
            .filter((result) => result !== undefined);
        return results.length === 0 || results.includes(false);
    }
    getMatcher(key) {
        let matcherKey, matcher;
        let isExact = false;
        if (typeof key === "function") {
            matcherKey = key;
            if (!this.matchers.has(matcherKey)) {
                this.matchers.set(matcherKey, key);
            }
            matcher = this.matchers.get(matcherKey);
        } else if (key instanceof RegExp) {
            const statelessFlags = key.flags.replace(/[gy]/g, "");
            matcherKey = `re:${key.source}/${statelessFlags}`;
            if (!this.matchers.has(matcherKey)) {
                const statelessRegExp = new RegExp(key.source, statelessFlags);
                this.matchers.set(matcherKey, (testKey) => statelessRegExp.test(testKey));
            }
            matcher = this.matchers.get(matcherKey);
        } else if (typeof key === "string") {
            matcherKey = `str:${key}`;
            isExact = true;
        } else {
            throw new TypeError("Rule key must be a string, RegExp, or function.");
        }
        return { matcherKey, matcher, isExact };
    }
    processData(
        dataMap,
        {
            getRuleArgs = (...args) => args,
            onPass = () => {},
            onFail = () => {},
            onMiss = () => {},
        } = {}
    ) {
        const missing = this.required.difference(this.blocked);
        loopExisting: for (const [key, value] of dataMap.entries()) {
            if (this.blocked.has(key)) {
                onFail(key, value);
                continue;
            }
            for (const matcherKey of this.blockedMatcherKeys) {
                const matcher = this.matchers.get(matcherKey);
                if (matcher(key)) {
                    missing.delete(key);
                    onFail(key, value);
                    continue loopExisting;
                }
            }
            const matcherKeys = [];
            if (this.allowed.has(key)) {
                const { matcherKey } = this.getMatcher(key);
                matcherKeys.push(matcherKey);
            }
            for (const matcherKey of this.allowedMatcherKeys) {
                const matcher = this.matchers.get(matcherKey);
                if (matcher(key)) {
                    matcherKeys.push(matcherKey);
                }
            }
            if (
                (this.defaultAllowed || matcherKeys.length > 0) &&
                this.checkRule(matcherKeys, ...getRuleArgs(value))
            ) {
                onPass(key, value);
                if (this.required.has(key)) {
                    missing.delete(key);
                }
            } else {
                onFail(key, value);
            }
        }
        loopMissing: for (const key of missing) {
            for (const matcherKey of this.blockedMatcherKeys) {
                const matcher = this.matchers.get(matcherKey);
                if (matcher(key)) {
                    continue loopMissing;
                }
            }
            onMiss(key);
        }
    }
}
