import { _t, TranslatedString } from "@web/core/l10n/translation";
import { patch } from "@web/core/utils/patch";
import { escapeRegExp } from "@web/core/utils/strings";

/**
 * @typedef {{
 *  context: string;
 *  translated: boolean;
 *  source: string;
 *  translation: string;
 * }} ContextualizedTranslation
 */

/**
 * @template [T=unknown]
 * @typedef {import("@web/core/utils/strings").Substitutions<T>} Substitutions
 */

/**
 * @param {string} context
 * @param {string} translation
 */
function contextualizeTranslation(context, translation) {
    if (RE_CONTEXTUALIZED_TRANSLATION.test(translation)) {
        return translation;
    }
    // If string is not already contextualized, it means that:
    // - the string is not translated;
    // - source === translation.
    return String.raw({ raw: CTX_TRANSLATION_TEMPLATE }, context, "0", translation, translation);
}

/**
 * Pattern that will be used to format or parse contextualized translations.
 * Mirrored with the homonymous constant in {@link addons/translation_mode/tools/translate.py}.
 */
const CONTEXTUALIZED_TRANSLATION_FORMAT = "_(%s,%s{%s}[%s])";

const CTX_TRANSLATION_TEMPLATE = CONTEXTUALIZED_TRANSLATION_FORMAT.split("%s");
const RE_CONTEXTUALIZED_TRANSLATION = new RegExp(
    String.raw(
        { raw: CTX_TRANSLATION_TEMPLATE.map(escapeRegExp) },
        "(?<context>[\\w-]+)", // translation context (i.e. module)
        "(?<translated>0|1)", // 1 if translated, else 0
        "(?<source>.*?)", // source string
        "(?<translation>.*)" // translated string
    )
);
const RE_ESCAPED_SUBSTITUTION = /%%s/g; // server-escaped substitutions in source strings

patch(TranslatedString.prototype, {
    valueOf() {
        const translation = super.valueOf();
        if (isTranslationModeEnabled()) {
            return contextualizeTranslation(this.context, translation);
        } else {
            return translation;
        }
    },
});

/**
 * @param {import("@web/env").OdooEnv} [env]
 */
export function isTranslationModeEnabled(env) {
    const debug = env?.debug ?? odoo.debug ?? "";
    return debug.includes("translate");
}

/**
 * @param {string} text
 * @returns {[value: string, translations: ContextualizedTranslation[]]}
 */
export function parseTranslatedText(text) {
    /** @type {ContextualizedTranslation[]} */
    const translations = [];
    if (!text || !RE_CONTEXTUALIZED_TRANSLATION.test(text)) {
        return [text, translations];
    }
    const translationStack = [];
    let pendingChars = "";
    let result = "";
    for (let i = 0; i < text.length; i++) {
        pendingChars += text[i];
        if (text.slice(i, i + 2) === CTX_TRANSLATION_TEMPLATE[0]) {
            if (!translationStack.length) {
                // Add pending chars except "_"
                result += pendingChars.slice(0, -1);
                pendingChars = pendingChars.slice(-1);
            }
            pendingChars += text[++i];
            translationStack.push([1, "", "", "", ""]);
            continue;
        } else if (!translationStack.length) {
            continue;
        }
        const currentTranslation = translationStack.at(-1);
        const partIndex = currentTranslation[0];
        const nextSpecialChars = CTX_TRANSLATION_TEMPLATE[partIndex];
        const len = nextSpecialChars.length;
        if (text.slice(i, i + len) !== nextSpecialChars) {
            // Not a special character: add the char to the current part
            currentTranslation[partIndex] += text[i];
            continue;
        }
        // Special characters: switch to next special
        currentTranslation[0]++;
        if (len > 1) {
            // If special char sequence is longer than 1
            // => increment cursor index
            i += len - 1;
        }
        if (partIndex === CTX_TRANSLATION_TEMPLATE.length - 1) {
            // Arrived at the end of the pattern:
            // => add translation to result
            const [, context, translated, source, translation] = translationStack.pop();
            if (translationStack.length) {
                translationStack.at(-1)[partIndex] += translation;
            } else {
                result += translation;
            }
            translations.push({
                context,
                translated: translated === "1",
                source: source.replace(RE_ESCAPED_SUBSTITUTION, "%s"),
                translation,
            });
            pendingChars = "";
        }
    }
    return [result + pendingChars, translations];
}

/**
 * Extracts translation for strings used in `@translation_mode` module, as they
 * should never be used in the DOM.
 * @type {_t}
 */
export function translationModeTranslateFn(source, ...substitutions) {
    const translation = _t(source, ...substitutions);
    return translation.match(RE_CONTEXTUALIZED_TRANSLATION)?.groups?.translation || translation;
}
