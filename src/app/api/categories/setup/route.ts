import { isCategorySet } from "@/lib/categories/category-set";
import { chooseCategorySet } from "@/lib/categories/setup-repository";
import { groupBody, groupRequest } from "@/lib/groups/http";
import { GroupError, object } from "@/lib/groups/validation";

/** The first-run answer: which starter list this Personal ledger gets. */
export async function POST(request: Request) {
  return groupRequest(request, async (userId) => {
    const { set } = object(await groupBody(request));
    if (!isCategorySet(set)) throw new GroupError("Choose simple or detailed categories.");
    return chooseCategorySet(userId, set);
  });
}
