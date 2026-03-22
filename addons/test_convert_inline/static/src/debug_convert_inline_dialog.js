import { DIMENSIONS, useEmailHtmlConverter } from "@mail/convert_inline/hooks";
import { loadIframe, loadIframeBundles } from "@mail/convert_inline/iframe_utils";
import { Component, onMounted, useRef, useState } from "@odoo/owl";
import { isBrowserSafari } from "@web/core/browser/feature_detection";
import { Dialog } from "@web/core/dialog/dialog";
import { registry } from "@web/core/registry";
import { renderToElement, renderToFragment } from "@web/core/utils/render";

const { DESKTOP, MOBILE } = DIMENSIONS;

export class DebugConvertInlineDialog extends Component {
    static template = "test_convert_inline.DebugConvertInlineDialog";
    static props = {
        fragment: { type: DocumentFragment },
        close: Function,
    };
    static components = {
        Dialog,
    };

    setup() {
        this.outputIframeRef = useRef("outputIframe");
        this.state = useState({
            isMobile: false,
            height: DESKTOP.height,
            width: DESKTOP.width,
        });
        const { updateLayoutDimensions, convertToEmailHtml } = useEmailHtmlConverter({
            Plugins: [
                ...registry.category("mail-html-conversion-core-plugins").getAll(),
                ...registry.category("mail-html-conversion-main-plugins").getAll(),
                ...registry.category("mass-mailing-html-conversion-plugins").getAll(),
            ],
            bundles: [
                "mass_mailing.assets_iframe_style",
                "mass_mailing.assets_email_html_conversion",
            ],
            services: this.env.services,
            targetRef: useRef("referenceIframe"),
            isVisible: true,
        });
        this.updateConverterLayoutDimensions = updateLayoutDimensions;

        onMounted(() => {
            const iframe = this.outputIframeRef.el;
            const promises = [
                loadIframeBundles(iframe, ["mass_mailing.assets_email_html_conversion"]),
                loadIframe(iframe, () => {
                    iframe.contentDocument.head.append(
                        renderToFragment("mail.EmailHtmlConverterHead")
                    );
                }),
            ];
            Promise.all(promises).then(async () => {
                const referenceElement = renderToElement("mail.EmailHtmlConverterReference");
                referenceElement.innerHTML = await convertToEmailHtml(this.props.fragment);
                iframe.contentDocument.body.append(referenceElement);
            });
        });
    }

    isBrowserSafari() {
        return isBrowserSafari();
    }

    updateLayoutDimensions(isMobile = false) {
        Object.assign(this.state, isMobile ? MOBILE : DESKTOP);
        this.updateConverterLayoutDimensions(isMobile ? MOBILE : DESKTOP);
        this.state.isMobile = isMobile;
    }
}
