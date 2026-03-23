import { patch } from "@web/core/utils/patch";
import { AvatarCardPopover } from "@mail/discuss/web/avatar_card/avatar_card_popover";
import { useService } from "@web/core/utils/hooks";
import { user } from "@web/core/user";

export const patchAvatarCardPopover = {
    setup() {
        super.setup();
        this.orm = useService("orm");
        this.userInfoTemplate = "hr.avatarCardUserInfos";
    },
    get email() {
        return this.employeeId?.work_email || super.email;
    },
    get phone() {
        return this.employeeId?.work_phone || super.phone;
    },
    get employeeId() {
        const sortedEmployees = [...(this.partner?.employee_ids ?? [])].sort(
            (e1, e2) =>
                (e1.user_id?.id ?? Infinity) - (e2.user_id?.id ?? Infinity) ||
                e2.active - e1.active ||
                e2.id - e1.id
        );
        return (
            sortedEmployees.find(
                (employee) => employee.company_id?.id === user.activeCompany?.id
            ) || sortedEmployees[0]
        );
    },
    async getProfileAction() {
        if (!this.employeeId) {
            return super.getProfileAction(...arguments);
        }
        return this.orm.call("hr.employee", "get_formview_action", [this.employeeId.id]);
    },
};

export const unpatchAvatarCardPopover = patch(AvatarCardPopover.prototype, patchAvatarCardPopover);
