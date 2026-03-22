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
