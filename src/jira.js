import api, { route } from "@forge/api";
import { request, check } from "./service.js";
const get = (path) => request(() => api.asUser().requestJira(path));
export const jira = {
  async open(id) {
    const { fields } = await (
      await get(route`/rest/api/3/issue/${id}?fields=summary,attachment`)
    ).json();
    const { permissions } = await (
      await get(
        route`/rest/api/3/mypermissions?issueId=${id}&permissions=EDIT_ISSUES,ADD_COMMENTS`,
      )
    ).json();
    return {
      files: fields.attachment || [],
      summary: fields.summary,
      edit: permissions.EDIT_ISSUES.havePermission,
      comment: permissions.ADD_COMMENTS.havePermission,
    };
  },
  async picture(file) {
    const bytes = Buffer.from(
      await (
        await get(
          route`/rest/api/3/attachment/content/${file.id}?redirect=false`,
        )
      ).arrayBuffer(),
    );
    check(bytes.length === file.size && bytes.length <= 3000000, "picture");
    return bytes.toString("base64");
  },
};
