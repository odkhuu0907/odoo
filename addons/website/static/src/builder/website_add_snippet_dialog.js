import { AddSnippetDialog } from "@html_builder/snippets/add_snippet_dialog";

export class WebsiteAddSnippetDialog extends AddSnippetDialog {
    static template = "website.AddSnippetDialog";

    setup() {
        super.setup();
        this.state.isMobilePreviewSnippet = false;
    }

    toggleMobilePreviewSnippet() {
        this.state.isMobilePreviewSnippet = !this.state.isMobilePreviewSnippet;
        const iframeContent = this.iframeRef.el;
        const htmlContent = iframeContent.contentDocument.documentElement;
        iframeContent.classList.toggle("o_is_mobile_preview_iframe");
        htmlContent.classList.toggle("o_is_mobile_preview_html");
    }
}
