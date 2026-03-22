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

export class Rules {
    required = new Set();
    allowed = new Set();
    violationPredicates = new ArrayMap();
    constructor({ strict = true } = {}) {
        // When processing data in strict mode, triggers a violation if a key
        // that is not in `allowed` is encountered.
        this.strict = strict;
    }
    has(key, required = false) {
        if (required) {
            return this.required.has(key);
        }
        return this.allowed.has(key);
    }
    add(key, required = false) {
        this.allowed.add(key);
        if (required) {
            this.required.add(key);
        }
    }
    set(key, violationPredicates, required = false) {
        this.add(key, required);
        if (violationPredicates) {
            this.violationPredicates.concat(violationPredicates, key);
        }
    }
    get(key, required = false) {
        if (!this.has(key)) {
            this.add(key, required);
        }
        return this.violationPredicates.get(key);
    }
    requiredKeys() {
        return this.required.keys();
    }
    allowedKeys() {
        return this.allowed.keys();
    }
    /**
     * A rule passes if
     * - no violation predicate returned true
     * or
     * - at least one violation predicate returned false (bypass)
     *
     * @param {string} key
     * @param  {...any} args
     * @returns {boolean}
     */
    checkRule(key, ...args) {
        const results = this.violationPredicates
            .get(key)
            .map((predicate) => predicate(...args))
            .filter((result) => result !== undefined);
        return results.length === 0 || results.includes(false);
    }
    processData(
        dataMap,
        {
            getRuleArgs = (...args) => args,
            onSuccess = () => {},
            onViolation = () => {},
            onMiss = () => {},
        } = {}
    ) {
        const missing = new Set(this.required);
        for (const [key, value] of dataMap.entries()) {
            if ((!this.strict || this.has(key)) && this.checkRule(key, ...getRuleArgs(value))) {
                onSuccess(key, value);
                if (this.has(key, true)) {
                    missing.delete(key);
                }
            } else {
                onViolation(key, value);
            }
        }
        for (const key of missing) {
            onMiss(key);
        }
    }
}
