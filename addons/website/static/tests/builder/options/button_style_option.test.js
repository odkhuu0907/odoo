import { describe, expect, queryFirst, queryOne, test } from "@odoo/hoot";
import {
    defineWebsiteModels,
    setupWebsiteBuilder,
} from "@website/../tests/builder/website_helpers";
import { contains, patchWithCleanup } from "@web/../tests/web_test_helpers";
import { animationFrame } from "@odoo/hoot-dom";
import { CustomizeWebsitePlugin } from "@website/builder/plugins/customize_website_plugin";

describe.current.tags("desktop");
defineWebsiteModels();

test("fill color preview shows the hover fill color in outline mode", async () => {
    await setupWebsiteBuilder(
        '<p><a href="https://test.com/" class="btn btn-outline-custom" >Link label</a></p>',
        { loadIframeBundles: true }
    );
    await contains(":iframe p > a").click();

    // Set a background color
    await contains("[data-label=Fill] .o_we_color_preview").click();
    await contains(".o_color_button[data-color='#0000FF']").click();

    expect(":iframe p > a").toHaveStyle(
        "background-color: rgba(0, 0, 0, 0); background-image: none",
        {
            message:
                "When not hovering, the button background should be transparent in outline mode",
        }
    );
    expect(":iframe p > a").toHaveStyle("background-color: rgb(0, 0, 255)", { inline: true });
    expect("[data-label=Fill] .o_we_color_preview").toHaveStyle(
        "background-color: rgb(0, 0, 255)",
        { inline: true, message: "The fill color preview should show the hover fill color" }
    );

    // Set a background gradient
    await contains("[data-label=Fill] .o_we_color_preview").click();
    await contains(".gradient-tab").click();
    const gradientButton = queryFirst(".o_gradient_color_button");
    const gradient = gradientButton.dataset.color;
    await contains(gradientButton).click();

    expect(":iframe p > a").toHaveStyle(
        "background-color: rgba(0, 0, 0, 0); background-image: none",
        {
            message:
                "When not hovering, the button background should be transparent in outline mode",
        }
    );
    expect(":iframe p > a").toHaveStyle({ "background-image": gradient }, { inline: true });
    expect("[data-label=Fill] .o_we_color_preview").toHaveStyle(
        { "background-image": gradient },
        { inline: true, message: "The fill color preview should show the hover fill color" }
    );
});

test("keep current style when switching from button", async () => {
    await setupWebsiteBuilder('<p><a href="#" class="btn btn-secondary">Button Secondary</a></p>', {
        loadIframeBundles: true,
    });

    const computedStyle = getComputedStyle(queryOne(":iframe p > a"));
    const buttonSecondaryStyles = {
        "background-color": computedStyle.backgroundColor,
        border: computedStyle.border,
        color: computedStyle.color,
    };
    await contains(":iframe p > a").click();

    expect("[data-label=Type] .o-hb-select-toggle").toHaveText("Button Secondary");
    await contains("[data-label=Type] .o-hb-select-toggle").click();
    await contains(".o_popover .dropdown-item:contains('Custom')").click();

    expect(":iframe p > a").toHaveClass("btn btn-custom");
    expect(":iframe p > a").toHaveStyle(buttonSecondaryStyles, { inline: true });
});

test("button preview should have the correct color combination", async () => {
    await setupWebsiteBuilder(
        '<p><a href="#" class="btn btn-primary o_cc2">CC2</a><a href="#" class="btn btn-secondary">CC1 (implicit)</a></p>',
        {
            loadIframeBundles: true,
        }
    );

    await contains(":iframe p > a.o_cc2").click();
    expect(".o-hb-button-syle-preview:not(.o_cc2)").toHaveCount(0);
    expect(".o-hb-button-syle-preview.o_cc2").toHaveCount(4);

    await contains(":iframe p > a.btn-secondary").click();
    expect(".o-hb-button-syle-preview:not(.o_cc1)").toHaveCount(0);
    expect(".o-hb-button-syle-preview.o_cc1").toHaveCount(4);
});

test("button preview should fetch radius and font from CustomizeWebsitePlugin", async () => {
    patchWithCleanup(CustomizeWebsitePlugin.prototype, {
        getWebsiteVariableValue(variable) {
            if (variable === "btn-border-radius") {
                return "42px";
            } else if (variable === "buttons-font") {
                return "serif";
            }
        },
    });
    await setupWebsiteBuilder('<p><a href="#" class="btn btn-primary">clickme</a></p>', {
        loadIframeBundles: true,
    });

    const targetStyle = {
        "border-radius": "42px",
        "font-family": "serif",
    };

    await contains(":iframe p > a.btn-primary").click();
    expect(".o-hb-button-syle-preview").toHaveCount(4);
    expect(".o-hb-select-toggle .o-hb-button-syle-preview.btn-primary").toHaveStyle(targetStyle);
    expect(".o-hb-select-dropdown-item .o-hb-button-syle-preview.btn-primary").toHaveStyle(
        targetStyle
    );
    expect(".o-hb-select-dropdown-item .o-hb-button-syle-preview.btn-secondary").toHaveStyle(
        targetStyle
    );
    expect(".o-hb-select-dropdown-item .o-hb-button-syle-preview.btn-custom").toHaveStyle(
        targetStyle
    );
});

test("should have a button linking to theme tab", async () => {
    await setupWebsiteBuilder('<p><a href="#" class="btn btn-primary o_cc2">CC2</a></p>', {
        loadIframeBundles: true,
    });

    await contains(":iframe p > a.o_cc2").click();
    await contains("a.o-hb-button-style-btn-edit").click();
    await animationFrame();
    expect("button[data-name='theme']").toHaveClass("active");
});
