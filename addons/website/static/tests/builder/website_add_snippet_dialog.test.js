import { confirmAddSnippet } from "@html_builder/../tests/helpers";
import { contains } from "@web/../tests/web_test_helpers";
import { expect, test } from "@odoo/hoot";
import {
    defineWebsiteModels,
    setupWebsiteBuilderWithSnippet,
    waitForSnippetDialog,
} from "./website_helpers";

defineWebsiteModels();

async function openSnippetDialog() {
    await contains(
        ".o-snippets-menu #snippet_groups .o_snippet_thumbnail .o_snippet_thumbnail_area"
    ).click();
    await waitForSnippetDialog();
}

const MOBILE_BTN = ".o_add_snippet_dialog button[title='Mobile Preview']";
const SNIPPET_IFRAME = ".o_add_snippet_dialog iframe.o_add_snippet_iframe";

test("Mobile preview button is visible in the website snippet dialog", async () => {
    await setupWebsiteBuilderWithSnippet("s_banner");
    await openSnippetDialog();
    expect(MOBILE_BTN).toHaveCount(1);
    expect(`${MOBILE_BTN} .fa-mobile`).toHaveCount(1);
});

test("Toggling mobile preview button adds mobile CSS classes to the snippet iframe", async () => {
    await setupWebsiteBuilderWithSnippet("s_banner");
    await openSnippetDialog();
    expect(MOBILE_BTN).not.toHaveClass("active");
    expect(SNIPPET_IFRAME).not.toHaveClass("o_is_mobile_preview_iframe");
    await contains(MOBILE_BTN).click();
    expect(MOBILE_BTN).toHaveClass("active");
    expect(SNIPPET_IFRAME).toHaveClass("o_is_mobile_preview_iframe");
    const iframeEl = document.querySelector(SNIPPET_IFRAME);
    expect(iframeEl.contentDocument.documentElement).toHaveClass("o_is_mobile_preview_html");
});

test("Toggling mobile preview button twice restores original (non-mobile) state", async () => {
    await setupWebsiteBuilderWithSnippet("s_banner");
    await openSnippetDialog();
    await contains(MOBILE_BTN).click();
    expect(MOBILE_BTN).toHaveClass("active");
    expect(SNIPPET_IFRAME).toHaveClass("o_is_mobile_preview_iframe");
    await contains(MOBILE_BTN).click();
    expect(MOBILE_BTN).not.toHaveClass("active");
    expect(SNIPPET_IFRAME).not.toHaveClass("o_is_mobile_preview_iframe");
    const iframeEl = document.querySelector(SNIPPET_IFRAME);
    expect(iframeEl.contentDocument.documentElement).not.toHaveClass("o_is_mobile_preview_html");
});

test("Toggling mobile button switches snippet grid between 3 columns (mobile) and 2 columns (desktop)", async () => {
    await setupWebsiteBuilderWithSnippet("s_banner");
    await openSnippetDialog();
    const iframeEl = document.querySelector(SNIPPET_IFRAME);
    const iframeDoc = iframeEl.contentDocument;
    expect(iframeDoc.querySelectorAll(".o_snippets_preview_row > .col-lg-6")).toHaveCount(2);
    await contains(MOBILE_BTN).click();
    expect(MOBILE_BTN).toHaveClass("active");
    expect(iframeDoc.querySelectorAll(".o_snippets_preview_row > .col-lg-6")).toHaveCount(3);
    await contains(MOBILE_BTN).click();
    expect(MOBILE_BTN).not.toHaveClass("active");
    expect(iframeDoc.querySelectorAll(".o_snippets_preview_row > .col-lg-6")).toHaveCount(2);
});

test("Selecting a snippet while mobile preview is active drops it into the website", async () => {
    const { getEditableContent } = await setupWebsiteBuilderWithSnippet("s_banner");
    await openSnippetDialog();
    await contains(MOBILE_BTN).click();
    expect(MOBILE_BTN).toHaveClass("active");
    await confirmAddSnippet("s_banner");
    expect(".o_add_snippet_dialog").toHaveCount(0);
    const editableContent = getEditableContent();
    expect(editableContent.querySelector("[data-snippet='s_banner']")).not.toBe(null);
});
