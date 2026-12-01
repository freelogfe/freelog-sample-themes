import { freelogApp, type ExhibitInfo, type ResponseDataType } from "freelog-runtime";

const WEB_WORK_TYPE = "网页作品";
const WEB_WORK_CODE = "RT033";
export const PAGE_SIZE = 24;

export interface Work {
  id: string;
  title: string;
  cover: string;
  description: string;
  author: string;
  deploymentFramework: string;
  gradioAppUrl: string;
}

export type AccessState = "available" | "requires-auth" | "unavailable";

type Exhibit = ExhibitInfo & {
  articleInfo: ExhibitInfo["articleInfo"] & {
    intro?: string;
    coverImages?: string[];
    status?: number;
    resourceTypeCode?: string;
  };
};

function payload<T>(response: ResponseDataType<T>, message: string): T {
  const body = response?.data;
  if (!body || (body.errCode !== undefined && body.errCode !== 0) || !("data" in body)) {
    throw new Error(message);
  }
  return body.data;
}

function isListed(exhibit: Exhibit | null): exhibit is Exhibit {
  if (!exhibit?.exhibitId || exhibit.onlineStatus !== 1 || !exhibit.articleInfo || exhibit.articleInfo.status === 2) {
    return false;
  }
  const { resourceType, resourceTypeCode } = exhibit.articleInfo;
  if (resourceTypeCode) return resourceTypeCode === WEB_WORK_CODE;
  const typeName = Array.isArray(resourceType) ? resourceType.at(-1) : resourceType;
  return typeName === WEB_WORK_TYPE;
}

function toWork(exhibit: Exhibit): Work {
  const properties = exhibit.versionInfo?.exhibitProperty;
  const framework = properties?.deployType;
  const appUrl = properties?.gradioAppUrl;
  return {
    id: exhibit.exhibitId,
    title: exhibit.exhibitTitle || exhibit.exhibitName || "未命名作品",
    description: exhibit.exhibitIntro || exhibit.articleInfo?.intro || "",
    cover: exhibit.coverImages?.[0] || exhibit.articleInfo?.coverImages?.[0] || "",
    author: exhibit.articleInfo?.articleOwnerName || "",
    deploymentFramework: typeof framework === "string" ? framework.trim() : "",
    gradioAppUrl: typeof appUrl === "string" ? appUrl.trim() : "",
  };
}

export async function listWorks(page = 1): Promise<{ items: Work[]; total: number }> {
  if (!Number.isSafeInteger(page) || page < 1) throw new Error("无效的作品页码");
  const response = await freelogApp.getExhibitListByPage({
    skip: (page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE,
    sort: "createDate:-1",
    onlineStatus: 1,
    articleResourceTypes: WEB_WORK_TYPE,
  });
  const data = payload(response, "作品目录加载失败");
  if (!Array.isArray(data?.dataList) || !Number.isSafeInteger(data.totalItem) || data.totalItem < 0) {
    throw new Error("作品目录数据异常");
  }
  // Pagination advances through the backend result set, including withdrawn entries.
  return { items: data.dataList.filter(isListed).map(toWork), total: data.totalItem };
}

export async function getWork(id: string): Promise<Work | null> {
  // The SDK interpolates this public route parameter directly into a URL path.
  if (!/^[\w-]+$/.test(id)) return null;
  const response = await freelogApp.getExhibitById(id, { isLoadVersionProperty: 1 });
  const exhibit = payload(response, "作品信息加载失败");
  return isListed(exhibit) && exhibit.exhibitId === id ? toWork(exhibit) : null;
}

export async function getAccess(id: string): Promise<AccessState> {
  const response = await freelogApp.getExhibitAuthStatus(id);
  const statuses = payload(response, "作品授权状态查询失败");
  if (!Array.isArray(statuses)) throw new Error("作品授权状态数据异常");
  const status = statuses.find(item => item.exhibitId === id);
  if (status?.defaulterIdentityType === 0 && status.isAuth !== false) return "available";
  if (status?.defaulterIdentityType === 4) return "requires-auth";
  return "unavailable";
}

export async function requestAccess(id: string): Promise<AccessState | "cancelled"> {
  const result = await freelogApp.addAuth(id, { immediate: true });
  if (result.status === freelogApp.resultType.USER_CANCEL) return "cancelled";
  if (result.status === freelogApp.resultType.SUCCESS) return getAccess(id);
  if (result.status === freelogApp.resultType.OFFLINE) return "unavailable";
  throw new Error("作品授权未完成");
}
