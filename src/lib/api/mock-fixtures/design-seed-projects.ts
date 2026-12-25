/**
 * The projects the app's own mock starts with (`seedProjects`), so that every state a customer meets on the way from a
 * design to a quote can be opened: ready to ask, asked and waiting, answered, drafts only, empty, closed. A test's store
 * starts with none.
 */

import { MOCK_BROWN_BAG, MOCK_RED_CUP } from "./deal-goods";
import {
  customerSkuCode,
  stableGuid,
  type PrintRow,
  type ProjectQuoteRequestRow,
  type ProjectRow,
} from "./design-rows";
import { namedDocument } from "./design-seed-documents";
import { DAY, HOUR, type Seed } from "./design-seed-rows";

import type { DesignMockState } from "./design-rows";

export const MOCK_PROJECT_IDS = {
  /** The one the seeded quote QT-20261118-0105 names (mock-fixtures/quotes.ts): answered. */
  cups: "5a1e3300-0000-4000-8000-000000000001",
  /** Chat by deal's demo conversations are about these two (`chat-seed-deals.ts`): ready to ask, and waiting. */
  tet: "5a1e3300-0000-4000-8000-0000000000a1",
  mooncake: "5a1e3300-0000-4000-8000-0000000000a2",
  opening: "5a1e3300-0000-4000-8000-0000000000a3",
  empty: "5a1e3300-0000-4000-8000-0000000000a4",
  /** The goods the demo orders were made of (mock-fixtures/orders.ts): what "Đặt lại" asks for again. */
  closed: "5a1e3300-0000-4000-8000-0000000000a5",
} as const;

/** The SENT quote of the demo customer (`MOCK_QUOTE_IDS.sent`), written out: this seed must load without the quotes'. */
const ANSWER = { id: "5a1e0000-0000-4000-8000-000000000001", number: "QT-20261118-0105" };

interface SeedGoods {
  sku: string;
  name: string;
  /** What the quotes and orders call the product and its code, where the catalogue has none of that name. */
  product?: string;
  code?: string;
  status: "APPROVED" | "PENDING_REVIEW" | "DRAFT";
  /** The picture its submission carries, under `public/print`; a draft never sent has none. */
  picture?: string;
  returned?: string;
  /** Asked in the project's request. */
  cartons?: number;
}

interface SeedProject {
  id: string;
  name: string;
  description: string | null;
  status?: ProjectRow["status"];
  /** Days since it was made, and hours since anything in it changed. */
  madeDays: number;
  touchedHours: number;
  goods: readonly SeedGoods[];
  request?: "OPEN" | "ANSWERED";
}

const PROJECTS: readonly SeedProject[] = [
  {
    id: MOCK_PROJECT_IDS.tet,
    name: "Ly giấy Tết 2027",
    description: "Ly và túi giấy dùng từ 23 tháng Chạp đến hết Tết.",
    madeDays: 24,
    touchedHours: 1,
    goods: [
      {
        sku: "CUP-PAPER-12OZ-WHT",
        name: "Ly Tết đỏ mận",
        status: "APPROVED",
        picture: "design-cup-paper-white",
      },
      {
        sku: "CUP-KRAFT-12OZ",
        name: "Ly Tết kraft",
        status: "APPROVED",
        picture: "design-cup-kraft",
      },
      {
        sku: "CUP-PP-500ML",
        name: "Ly Tết nhựa mờ",
        status: "PENDING_REVIEW",
        picture: "design-cup-pp",
      },
      {
        sku: "BAG-WHITE-M",
        name: "Túi Tết trắng",
        status: "DRAFT",
        picture: "design-bag-kraft-white",
        returned: "Dòng chữ dưới chân túi nằm sát nếp gấp, vui lòng dời lên khoảng 1 cm.",
      },
    ],
  },
  {
    id: MOCK_PROJECT_IDS.cups,
    name: "Bộ ly quán Nhà Mình",
    description: "Ly mang đi và túi giấy cho quán Nhà Mình.",
    madeDays: 45,
    touchedHours: 3,
    goods: [
      // The two lines of the quote that answers it, by the same names, pictures and cartons.
      {
        sku: "CUP-PAPER-12OZ-WHT",
        name: MOCK_RED_CUP.designName,
        product: MOCK_RED_CUP.productName,
        code: MOCK_RED_CUP.sku,
        status: "APPROVED",
        picture: "design-cup-paper-white",
        cartons: 60,
      },
      {
        sku: "BAG-KRAFT-M",
        name: MOCK_BROWN_BAG.designName,
        product: MOCK_BROWN_BAG.productName,
        code: MOCK_BROWN_BAG.sku,
        status: "APPROVED",
        picture: "design-bag-kraft-brown",
        cartons: 30,
      },
      {
        sku: "CUP-PET-500ML",
        name: "Ly nhựa trong in logo",
        status: "APPROVED",
        picture: "design-cup-pet",
      },
    ],
    request: "ANSWERED",
  },
  {
    id: MOCK_PROJECT_IDS.mooncake,
    name: "Ly và túi Trung thu",
    description: "Ly giấy và túi kraft bán cùng bánh Trung thu.",
    madeDays: 59,
    touchedHours: 26,
    goods: [
      {
        sku: "CUP-CUSTOM-LOGO",
        name: "Ly Trung thu",
        status: "APPROVED",
        picture: "design-cup-paper-everyday",
        cartons: 40,
      },
      {
        sku: "BAG-KRAFT-S",
        name: "Túi Trung thu",
        status: "APPROVED",
        picture: "design-bag-kraft-brown",
        cartons: 20,
      },
    ],
    request: "OPEN",
  },
  {
    id: MOCK_PROJECT_IDS.opening,
    name: "Khai trương chi nhánh 2",
    description: null,
    madeDays: 6,
    touchedHours: 50,
    goods: [
      { sku: "CUP-PP-700ML", name: "Ly khai trương 700ml", status: "DRAFT" },
      { sku: "CUP-PAPER-8OZ-KRAFT", name: "Ly khai trương 8oz", status: "DRAFT" },
    ],
  },
  {
    id: MOCK_PROJECT_IDS.empty,
    name: "Nước ép mùa hè",
    description: null,
    madeDays: 4,
    touchedHours: 96,
    goods: [],
  },
  {
    id: MOCK_PROJECT_IDS.closed,
    name: "Ly và túi mang đi",
    description: "Ba mẫu ly và một mẫu túi in đợt đầu.",
    status: "ARCHIVED",
    madeDays: 190,
    touchedHours: 20 * 24,
    // By the names, the codes and the pictures of the orders' lines.
    goods: [
      {
        sku: "CUP-PAPER-12OZ-WHT",
        name: "Ly mang đi mùa lễ hội",
        code: "CUP-PW-12OZ-HOAINAM",
        status: "APPROVED",
        picture: "design-cup-paper-white",
      },
      {
        sku: "CUP-PET-500ML",
        name: "Ly trà trái cây",
        code: "CUP-PET-500-HOAINAM",
        status: "APPROVED",
        picture: "design-cup-pet",
      },
      {
        sku: "CUP-PAPER-8OZ-KRAFT",
        name: "Ly kraft cà phê nóng",
        code: "CUP-KR-8OZ-HOAINAM",
        status: "APPROVED",
        picture: "design-cup-kraft",
      },
      {
        sku: "BAG-KRAFT-M",
        name: "Túi mang đi cỡ vừa",
        code: "BAG-KB-M-HOAINAM",
        status: "APPROVED",
        picture: "design-bag-kraft-brown",
      },
    ],
  },
];

const PRINT = { methodCode: "SCREEN", methodName: "In lụa", layout: "ONE_SIDE" };
const COLOURS = 2;

function printOf(status: SeedGoods["status"]): PrintRow {
  if (status === "DRAFT") return PRINT;
  return {
    ...PRINT,
    countedColours: COLOURS,
    maxColours: 6,
    ...(status === "APPROVED"
      ? { confirmed: { ...PRINT, colourCount: COLOURS, plateCount: COLOURS } }
      : {}),
  };
}

/** One design of a project, with the history that brought it where it stands. */
async function seedGoods(
  seed: Seed,
  project: SeedProject,
  goods: SeedGoods,
  id: string,
  approvedSeq: number,
): Promise<void> {
  const { ago } = seed;
  const { sku, name, product, code, status, picture, returned } = goods;
  const document = namedDocument(sku, `el-${id.slice(-4)}`, name);
  const made = ago((project.madeDays - 1) * DAY);
  const touched = ago(project.touchedHours * HOUR);
  const sent = ago(project.touchedHours * HOUR + 2 * DAY);
  const files = picture ? await seed.submitted(id, sent, `/print/${picture}.webp`) : [];
  const approved =
    status === "APPROVED"
      ? await seed.approval(
          stableGuid(`snapshot:${id}`),
          code ?? customerSkuCode(sku, approvedSeq),
          files,
          document,
        )
      : null;
  await seed.design(
    {
      id,
      sku,
      ...(product ? { productTitle: product } : {}),
      name,
      status,
      projectId: project.id,
      version: 3,
      createdAt: made,
      updatedAt: touched,
      submittedAt: picture ? sent : null,
      print: printOf(status),
      unitsPerCarton: sku.startsWith("BAG") ? 250 : 1000,
      ...(approved ? { approvedAt: touched, approval: approved.approval } : {}),
      ...(returned ? { lastReturn: { reason: returned, returnedAt: touched } } : {}),
    },
    document,
    [
      { type: "CREATED", at: made, version: 0, note: null },
      { type: "ADDED_TO_PROJECT", at: made, version: 1, note: project.name },
      ...(picture
        ? [{ type: "SUBMITTED_FOR_REVIEW" as const, at: sent, version: 2, note: null }]
        : []),
      ...(approved
        ? [{ type: "APPROVED" as const, at: touched, version: 3, note: approved.note }]
        : []),
      ...(returned ? [{ type: "RETURNED" as const, at: touched, version: 3, note: returned }] : []),
    ],
  );
}

/** The project's request over the designs that name their cartons. */
function requestOf(seed: Seed, project: SeedProject, ids: string[]): ProjectQuoteRequestRow {
  const day = (days: number) => seed.ago(-days * DAY).slice(0, 10);
  const answered = project.request === "ANSWERED";
  return {
    id: stableGuid(`request:${project.id}`),
    projectId: project.id,
    // The address book's default (customer-addresses.ts): the mock reads an ask without one as sent there.
    deliveryAddressId: "6f1c2a3b-4d5e-4f60-8a71-0b2c3d4e5f60",
    desiredDeliveryDate: day(45),
    desiredDeliveryDates: [day(45), day(66)],
    status: answered ? "CLOSED" : "OPEN",
    version: answered ? 1 : 0,
    requestedAt: seed.ago(answered ? 4 * DAY : project.touchedHours * HOUR),
    closedAt: answered ? seed.ago(DAY) : null,
    closedBy: answered ? stableGuid("user:mock-sales") : null,
    closedOutcome: answered ? "QUOTED" : null,
    ...(answered ? { quote: ANSWER } : {}),
    lines: project.goods.flatMap((goods, index) =>
      goods.cartons ? [{ designId: ids[index]!, cartons: goods.cartons }] : [],
    ),
  };
}

export async function seedProjects(
  seed: Seed,
): Promise<Pick<DesignMockState, "projects" | "projectEvents" | "projectQuoteRequests">> {
  const { ago } = seed;
  const requests: ProjectQuoteRequestRow[] = [];
  // The base seed's approved cup holds the first number.
  let approvedSeq = 1;
  for (const [at, project] of PROJECTS.entries()) {
    const ids = project.goods.map(
      (_, index) =>
        `7d51f000-0000-4000-8000-${String((at + 1) * 100 + index + 1).padStart(12, "0")}`,
    );
    for (const [index, goods] of project.goods.entries()) {
      approvedSeq += 1;
      await seedGoods(seed, project, goods, ids[index]!, approvedSeq);
    }
    if (project.request) requests.push(requestOf(seed, project, ids));
  }
  return {
    projects: PROJECTS.map(({ id, name, description, status, madeDays, touchedHours }, index) => ({
      id,
      seq: index + 1,
      name,
      description,
      status: status ?? "ACTIVE",
      version: 1,
      createdAt: ago(madeDays * DAY),
      updatedAt: ago(touchedHours * HOUR),
    })),
    projectEvents: PROJECTS.map(({ id, madeDays }) => ({
      projectId: id,
      type: "PROJECT_CREATED" as const,
      at: ago(madeDays * DAY),
      version: 1,
      note: null,
    })),
    projectQuoteRequests: requests,
  };
}
