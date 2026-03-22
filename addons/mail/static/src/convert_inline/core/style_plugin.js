import { Plugin } from "../plugin";
// import { withSequence } from "@html_editor/utils/resource";
import { parseCssText, parseSelector } from "@mail/convert_inline/css_parsers";
import { registry } from "@web/core/registry";
import { StyleInfo } from "./style_models";

export class StylePlugin extends Plugin {
    static id = "style";
    static dependencies = ["layoutSnapshotCache"];
    static shared = ["getInlineStyleInfo", "getStyleInfo"];
    resources = {
        on_layout_dimensions_updated_handlers: this.onLayoutDimensionsUpdated.bind(this),
        // TODO EGGMAIL: uncomment when applying mobile media queries based on rules
        // on_parse_layout_with_dimensions_handlers: this.registerCSSRule.bind(this),
        on_reference_content_loaded_handlers: this.registerCSSRules.bind(this),
        // TODO EGGMAIL NOW: probably remove this for good/refactor, only specific style should
        // be added, and we should probably let strategies apply the style on their template
        // template_node_created_handlers: withSequence(
        //     1,
        //     this.applyStyleInfoOnTemplateNode.bind(this)
        // ),
    };

    setup() {
        this.layoutToRules = new Map();
        this.elementToInlineStyleInfo = new WeakMap();
    }

    /**
     * @param {Object} [layoutDimensions]
     * @returns {WeakMap} elementToBlocks for requested layoutDimensions
     */
    getNodeToRules(layoutDimensions) {
        if (!layoutDimensions) {
            layoutDimensions = this.layoutDimensions;
        }
        if (!this.layoutToRules.has(layoutDimensions)) {
            this.layoutToRules.set(layoutDimensions, new WeakMap());
        }
        return this.layoutToRules.get(layoutDimensions);
    }

    onLayoutDimensionsUpdated(layoutDimensions) {
        this.layoutDimensions = layoutDimensions;
    }

    computeRuleInfo(complexSelector, rawRule) {
        if (!rawRule.style) {
            return;
        }
        const styleInfo = this.convertToStyleInfo(rawRule.style);
        if (styleInfo.size === 0) {
            return;
        }
        return {
            rawRule,
            complexSelector,
            styleInfo,
        };
    }

    computeDynamicValues(element, styleInfo) {
        let computedStyle;
        for (const [propertyName, propertyInfo] of styleInfo.entries()) {
            // TODO EGGMAIL: using the computed value is not equivalent
            // to resolving the calc|var, (e.g. line-height can be defined
            // without units and multiplied by the font-height, but the
            // computed value will be in px). A CSS parser would be
            // needed for full accuracy. Avoid using `calc` as much as
            // possible, as mail clients like outlook may not properly
            // interpret computed values as declared values. In case of bug
            // use MSO-specific style values to force it to use computed
            // values (e.g. mso-line-height-rule:exactly; for line-height).
            const simpleVarValue = this.getSimpleVarValue(
                propertyInfo.value,
                element,
                computedStyle
            );
            if (simpleVarValue !== undefined) {
                propertyInfo.value = simpleVarValue;
            } else if (
                propertyInfo.value.includes("calc(") ||
                propertyInfo.value.includes("var(")
            ) {
                // TODO EGGMAIL: Fix approximation: calc( or var( may be
                // part of a legit value, and other css functions may be
                // invalid for a given mail client
                computedStyle ??= this.getComputedStyle(element);
                propertyInfo.value = computedStyle.getPropertyValue(propertyName);
            }
        }
    }

    /**
     * Recursively try to identify simple var values. Only support a single
     * var() without a default value. Recursively look at variables until a
     * satisfactory value is found. Other complex cases are not handled.
     */
    getSimpleVarValue(value, element, computedStyle) {
        const getSimpleVar = (value) => {
            const [, simpleVar] = value.trim().match(/^var\(\s*(--\w{1}[\w-]*)\s*\)$/) ?? [];
            return simpleVar;
        };
        const simpleVar = getSimpleVar(value);
        if (simpleVar) {
            computedStyle ??= this.getComputedStyle(element);
            value = computedStyle.getPropertyValue(simpleVar);
            const recursionValue = this.getSimpleVarValue(value, element, computedStyle);
            if (recursionValue === undefined) {
                if (value.includes("calc(") || value.includes("var(")) {
                    // TODO EGGMAIL: Fix approximation: calc( or var( may be
                    // part of a legit value (not as css function), and other
                    // css functions may be invalid for a given mail client
                    return;
                } else {
                    return value;
                }
            } else {
                return recursionValue;
            }
        }
    }

    getInlineStyleInfo(element) {
        if (!this.elementToInlineStyleInfo.has(element)) {
            this.elementToInlineStyleInfo.set(element, this.convertToStyleInfo(element.style));
        }
        return this.elementToInlineStyleInfo.get(element);
    }

    /**
     * TODO EGGMAIL: if a node does not have rules, there is no cache
     * the provided styleInfo depends on the current layout, maybe we want
     * to provide the styleInfo for every known layout?
     * @param {HTMLElement} element
     * @param {Object} [layoutDimensions]
     */
    getStyleInfo(element, layoutDimensions) {
        const nodeRules = this.getNodeToRules(layoutDimensions).get(element);
        if (!nodeRules) {
            return this.getInlineStyleInfo(element);
        }
        if (nodeRules.styleInfo) {
            return nodeRules.styleInfo;
        }
        nodeRules.ruleInfos.sort((a, b) => {
            for (let i = 0; i < 3; i++) {
                const diff = a.complexSelector.specificity[i] - b.complexSelector.specificity[i];
                if (diff !== 0) {
                    return diff;
                }
            }
            return 0;
        });
        const styleInfo = new StyleInfo();
        // Start sequence at 1 because 0 is reserved for default values
        let sequence = 1;
        for (const ruleInfo of nodeRules.ruleInfos) {
            styleInfo.merge(ruleInfo.styleInfo, sequence);
            sequence++;
        }
        styleInfo.merge(this.getInlineStyleInfo(element), sequence);
        this.computeDynamicValues(element, styleInfo);
        nodeRules.styleInfo = styleInfo.toSorted();
        return nodeRules.styleInfo;
    }

    /**
     * @param {CSSStyleDeclaration} style
     * @returns {StyleInfo}
     */
    convertToStyleInfo(style) {
        const styleInfo = new StyleInfo();
        const propertyNames = parseCssText(style.cssText).map((property) => property.name);
        for (const propertyName of propertyNames) {
            const value = style.getPropertyValue(propertyName);
            if (value) {
                styleInfo.set(propertyName, {
                    value,
                    priority: style.getPropertyPriority(propertyName),
                });
            }
        }
        return styleInfo;
    }

    /**
     * TODO EGGMAIL: docstring, function objectives:
     * - associate relevant rules with every reference node
     */
    registerCSSRule(complexSelector, rawRule) {
        const reference = this.config.reference;
        const nodes = reference.querySelectorAll(complexSelector.selector);
        if (!nodes.length) {
            return;
        }
        const ruleInfo = this.computeRuleInfo(complexSelector, rawRule);
        if (!ruleInfo) {
            return;
        }
        for (const node of nodes) {
            const nodeToRules = this.getNodeToRules();
            const nodeRules = nodeToRules.get(node);
            if (!nodeRules) {
                nodeToRules.set(node, { ruleInfos: [ruleInfo] });
            } else {
                nodeRules.ruleInfos.push(ruleInfo);
            }
        }
    }

    /**
     * TODO EGGMAIL: should we support other type of rules?
     * Disclaimer, only supports STYLE, MEDIA, IMPORT rules
     * @returns {Array<CSSStyleRule>}
     */
    processRule(rule, processedSheets = new Set(), styleRules = []) {
        const win = this.config.referenceDocument.defaultView;
        if (rule.constructor.name === "CSSStyleRule" && rule.selectorText) {
            styleRules.push(rule);
        } else if (rule.constructor.name === "CSSMediaRule" && rule.conditionText) {
            if (win.matchMedia(rule.conditionText).matches) {
                for (const childRule of rule.cssRules) {
                    this.processRule(childRule, processedSheets, styleRules);
                }
            }
        } else if (
            rule.constructor.name === "CSSImportRule" &&
            rule.styleSheet &&
            !processedSheets.has(rule.styleSheet)
        ) {
            processedSheets.add(rule.styleSheet);
            try {
                for (const childRule of rule.styleSheet.cssRules) {
                    this.processRule(childRule, processedSheets, styleRules);
                }
            } catch (e) {
                console.warn("Can't read the css rules of: " + rule.styleSheet.href, e);
            }
        }
        return styleRules;
    }

    /**
     * Parse through the given document stylesheets, preprocess(*) them and return
     * the result as an array of objects, each containing a selector string , a
     * style object and a specificity number. Preprocessing involves grouping
     * whatever rules can be grouped together and precomputing their specificity so
     * as to sort them appropriately.
     *
     * TODO EGGMAIL: new docstring, function objectives:
     * - parse all stylesheets
     * - identify applicable rules
     * - split rules into parts on selector groups (comma-separated)
     *
     * @returns {Object[]} Array<{selector: string;
     *                            style: {[styleName]: string};
     *                            specificity: Array<Number>;}>
     */
    registerCSSRules() {
        if (this.layoutToRules.has(this.layoutDimensions)) {
            return;
        }
        const doc = this.config.referenceDocument;
        const processedSheets = new Set();
        for (const sheet of [...doc.styleSheets, ...doc.adoptedStyleSheets]) {
            if (processedSheets.has(sheet)) {
                continue;
            }
            processedSheets.add(sheet);

            let rules;
            try {
                rules = sheet.cssRules;
            } catch (e) {
                console.warn("Can't read the css rules of: " + sheet.href, e);
                continue;
            }
            for (const rule of rules || []) {
                const styleRules = this.processRule(rule, processedSheets);
                for (const styleRule of styleRules) {
                    const selectorList = parseSelector(styleRule.selectorText);
                    for (const complexSelector of selectorList) {
                        if (
                            !this.checkPredicates(
                                "is_blocked_rule_selector_predicates",
                                complexSelector
                            )
                        ) {
                            this.registerCSSRule(complexSelector, styleRule);
                        }
                    }
                }
            }
        }
    }

    /**
     * TODO EGGMAIL: remove or adapt depending on usage
     * When a reference element is cloned, its StyleInfo is inlined on the
     * clone (templateNode).
     */
    applyStyleInfoOnTemplateNode({ nodeInfo, templateNode }) {
        if (templateNode.nodeType !== Node.ELEMENT_NODE) {
            // Non-element nodes don't have a style attribute.
            return;
        }
        const referenceNode = nodeInfo.referenceNode;
        const styleInfo = this.getStyleInfo(referenceNode);
        for (const propertyName of styleInfo.keys()) {
            templateNode.style.setProperty(
                propertyName,
                styleInfo.getPropertyValue(propertyName),
                styleInfo.getPropertyPriority(propertyName)
            );
        }
    }
}

registry.category("mail-html-conversion-core-plugins").add(StylePlugin.id, StylePlugin);
