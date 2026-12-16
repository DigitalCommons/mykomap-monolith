/// <reference types="vitest"/>

import { expect, test, describe } from "vitest";
import Fastify from "fastify";
import qs from "qs";
import * as path from "node:path";
import fastifyPlugin from "../src/pluginApi";
import { MykomapRouterConfig } from "../src/routes";

const opts: MykomapRouterConfig = {
  mykomap: {
    dataRoot: path.join(import.meta.dirname, "data"),
  },
};

const fastify = Fastify({ querystringParser: (str) => qs.parse(str) });
fastify.register(fastifyPlugin, opts);

// Note: see src/api/contract.ts in the @mykomap/common module for definitions
// and documentation of the API.

describe("getDatasetLocations", () => {
  describe("dataset exists", () => {
    test("status code 200 and locations returned", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/locations",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual([
        [-0.12783, 51.50748],
        [3.92473, 46.85045],
        null,
        [150.523326, -34.731596],
        [150.525, -34.735],
        [-0.12783, 51.52],
        [-0.12783, 51.52],
      ]);
    });
  });

  describe("dataset does not exist", () => {
    test("status code 404", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-in-your-imagination/locations",
      });
      expect(res.statusCode).toBe(404);
    });
  });
});

describe("searchDataset", () => {
  describe("dataset exists", () => {
    test.each([
      "filter=country_id:GB:BMT20",
      "filter=country_id:GB:&text=pear",
      "filter=country+id:GB",
    ])("Malformed search query '%s' returns status code 400", async (query) => {
      const res = await fastify.inject({
        method: "GET",
        url: `/dataset/dataset-A/search?${query}`,
      });
      expect(res.statusCode).toBe(400);
    });

    test.each([
      "filter=organisational_structure:OS60",
      "filter=country_id:GB&filter=organisational_structure:OS60",
      "filter=made_up_prop:MUP1",
    ])(
      "Search query '%s' contains non-searchable prop so returns status code 400",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(400);
      },
    );

    test.each([
      "filter=primary_activity:ICA210&filter=primary_activity:ICA220",
      "filter=country_id:FR&filter=primary_activity:ICA210",
      "text=blahblahblah",
      "filter=primary_activity:ICA210&text=blahblahblah",
    ])("Search query '%s' matches no items", async (query) => {
      const res = await fastify.inject({
        method: "GET",
        url: `/dataset/dataset-A/search?${query}`,
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual([]);
    });

    test.each([
      "filter=country_id:GB&filter=typology:BMT20",
      "text=West+Street",
      "filter=country_id:GB&text=West+Street",
    ])("Search query '%s' matches only item 0", async (query) => {
      const res = await fastify.inject({
        method: "GET",
        url: `/dataset/dataset-A/search?${query}`,
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual([0, 5, 6]);
    });

    test.each([
      "filter=primary_activity:ICA230",
      "text=pears.coop",
      "text=pears+coop",
    ])("Search query '%s' matches only item 1", async (query) => {
      const res = await fastify.inject({
        method: "GET",
        url: `/dataset/dataset-A/search?${query}`,
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual([1]);
    });

    test.each(["filter=typology:BMT20", "text=coop"])(
      "Search query '%s' matches item 0 and 1",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toStrictEqual([0, 1, 5, 6]);
      },
    );

    test.each(["returnProps[]=name&page=0&pageSize=2"])(
      "Paginated search query '%s' returns the first 2 items",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toStrictEqual([
          { index: 0, name: "Apples Co-op" },
          { index: 1, name: "Pears United" },
        ]);
      },
    );

    test.each(["returnProps[]=name&page=1&pageSize=6"])(
      "Unconstrained paginated search query '%s' returns the final item",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toStrictEqual([
          { index: 6, name: "North Apples Co-op 2" },
        ]);
      },
    );

    test.each(["returnProps[]=name&page=1&pageSize=2"])(
      "Unconstrained paginated search query '%s' returns the second page items",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toStrictEqual([
          { index: 2, name: "Invisible Collab" },
          { index: 3, name: "Kangaroo Koop" },
        ]);
      },
    );

    test.each(["returnProps[]=name&page=2&pageSize=1&filter=country_id:GB"])(
      "Filtering paginated search query '%s' returns the second page items",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toStrictEqual([
          { index: 5, name: "North Apples Co-op" },
        ]);
      },
    );

    test.each(["returnProps[]=name&page=1&pageSize=1&text=apples"])(
      "Matching paginated search query '%s' returns the second page items",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toStrictEqual([
          { index: 5, name: "North Apples Co-op" },
        ]);
      },
    );

    test.each([
      "returnProps[]=name",
      "returnProps[]=name&pageSize=2",
      "returnProps[]=name&page=0",
      "returnProps[]=name&page=1",
    ])(
      "Search query '%s' with unspecified pagination params returns all items",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toStrictEqual([
          { index: 0, name: "Apples Co-op" },
          { index: 1, name: "Pears United" },
          { index: 2, name: "Invisible Collab" },
          { index: 3, name: "Kangaroo Koop" },
          { index: 4, name: "Koala Koop" },
          { index: 5, name: "North Apples Co-op" },
          { index: 6, name: "North Apples Co-op 2" },
        ]);
      },
    );

    test.each([
      "page=-1&pageSize=2",
      "page=1&pageSize=0", // pageSize=0 is prevented by the contract requiring it to be positive
      "page=0.5&pageSize=2",
      "page=1&pageSize=1.5",
    ])(
      "Paginated search query '%s' with bad params returns status code 400",
      async (query) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/search?${query}`,
        });
        expect(res.statusCode).toBe(400);
      },
    );
  });

  describe("dataset does not exist", () => {
    test("status code 404", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-in-your-imagination/search?filter=a:foo",
      });
      expect(res.statusCode).toBe(404);
    });
  });
});

describe("getTotals", () => {
  describe("dataset exists", () => {
    test("unfiltered totals count all items", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ any: 7, GB: 4, FR: 1, AU: 2 });
    });

    test("totals restricted by a multi-prop filter", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?filter=data_sources:CUK",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ any: 4, GB: 4 });
    });

    test("totals restricted by a single-value filter", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?filter=country_id:AU",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ any: 2, AU: 2 });
    });

    test("totals with multiple filters ANDed", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?filter=data_sources:DC&filter=country_id:GB",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ any: 3, GB: 3 });
    });

    test("unknown filter property returns status code 400", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?filter=not_a_prop:XX",
      });

      expect(res.statusCode).toBe(400);
    });

    test("totals counted by the field named in the field param", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?field=primary_activity",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({
        any: 7,
        ICA210: 3,
        ICA220: 1,
        ICA230: 1,
        ICA250: 2,
      });
    });

    test("field param combined with a filter", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?field=primary_activity&filter=country_id:GB",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ any: 4, ICA210: 3, ICA220: 1 });
    });

    test("items with no value for the field still count towards any", async (t) => {
      // test/cuk/R000003 has a null typology
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?field=typology",
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ any: 7, BMT20: 4, BMT50: 2 });
    });

    test("unknown field param returns status code 400", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-A/totals?field=not_a_prop",
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe("dataset does not exist", () => {
    test("status code 404", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/dataset/dataset-in-your-imagination/totals",
      });
      expect(res.statusCode).toBe(404);
    });
  });
});

const encodeBase64 = (data: string) => {
  return Buffer.from(data).toString("base64");
};

describe("getDatasetItem", () => {
  describe("dataset exists", () => {
    describe("item ix exists", () => {
      test("status code 200 and non-empty response", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("@0")}`,
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toBeTypeOf("object");
        expect(res.json()).toHaveProperty("name");
        expect(res.json()).toHaveProperty("index", 0);
      });

      test("returnProps not specified returns all properties", async () => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("@0")}`,
        });
        expect(res.statusCode).toBe(200);
        const body = res.json();
        expect(body).toHaveProperty("name", "Apples Co-op");
        expect(body).toHaveProperty("description", "We sell apples");
        expect(body).toHaveProperty("country_id", "GB");
        expect(body).toHaveProperty("index", 0);
      });

      test("returnProps with single property returns only that property and the id", async () => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("@0")}?returnProps[]=name`,
        });
        expect(res.statusCode).toBe(200);
        const body = res.json();
        expect(body).toStrictEqual({
          index: 0,
          id: "test/cuk/R000001",
          name: "Apples Co-op",
        });
      });

      test("returnProps with multiple properties returns only those properties and the id", async () => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("@0")}?returnProps[]=name&returnProps[]=description`,
        });
        expect(res.statusCode).toBe(200);
        const body = res.json();
        expect(body).toStrictEqual({
          index: 0,
          id: "test/cuk/R000001",
          name: "Apples Co-op",
          description: "We sell apples",
        });
      });

      test("returnProps with invalid property returns status code 400", async () => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("@0")}?returnProps[]=invalid_property`,
        });
        expect(res.statusCode).toBe(400);
      });

      test("returnProps with mix of valid and invalid properties returns status code 400", async () => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("@0")}?returnProps[]=name&returnProps[]=invalid_property`,
        });
        expect(res.statusCode).toBe(400);
      });
    });

    describe("item ix doesn't exist", () => {
      test("status code 404", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("@999")}`,
        });
        expect(res.statusCode).toBe(404);
      });
    });

    describe("item id exists", () => {
      test("status code 200 and non-empty response", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("test/cuk/R000001")}`, // the id in 0.json
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toBeTypeOf("object");
        expect(res.json()).toHaveProperty("name");
        expect(res.json()).toHaveProperty("index", 0);
      });

      test("returnProps with single property returns only that property and the id", async () => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("test/cuk/R000001")}?returnProps[]=name`,
        });
        expect(res.statusCode).toBe(200);
        const body = res.json();
        expect(body).toStrictEqual({
          index: 0,
          id: "test/cuk/R000001",
          name: "Apples Co-op",
        });
      });

      test("returnProps with multiple properties returns only those properties and the id", async () => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("test/cuk/R000001")}?returnProps[]=name&returnProps[]=website`,
        });
        expect(res.statusCode).toBe(200);
        const body = res.json();
        expect(body).toStrictEqual({
          index: 0,
          id: "test/cuk/R000001",
          name: "Apples Co-op",
          website: ["https://apples.coop", "https://orchards.coop"],
        });
      });
    });

    describe("item id doesn't exist", () => {
      test("status code 404", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: `/dataset/dataset-A/item/${encodeBase64("bad/test/cuk/R000001")}`,
        });
        expect(res.statusCode).toBe(404);
      });
    });
  });

  describe("dataset does not exist", () => {
    test("status code 404", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: `/dataset/dataset-in-your-imagination/item//${encodeBase64("@0")}`,
      });
      expect(res.statusCode).toBe(404);
    });
  });

  describe("getAbout", () => {
    describe("dataset exists", () => {
      test("status code 200 and non-empty response", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: "/dataset/dataset-A/about",
        });
        expect(res.statusCode).toBe(200);
        expect(res.body).toContain("published by Mr Douglas Quaid");
      });
    });

    describe("dataset does not exist", () => {
      test("status code 404", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: "/dataset/dataset-in-your-imagination/about",
        });
        expect(res.statusCode).toBe(404);
      });
    });
  });

  describe("getConfig", () => {
    describe("dataset exists", () => {
      test("status code 200 and non-empty response", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: "/dataset/dataset-A/config",
        });
        expect(res.statusCode).toBe(200);
        expect(res.json()).toBeTypeOf("object");
        expect(res.json()).toHaveProperty("vocabs");
      });
    });

    describe("dataset does not exist", () => {
      test("status code 404", async (t) => {
        const res = await fastify.inject({
          method: "GET",
          url: "/dataset/dataset-in-your-imagination/config",
        });
        expect(res.statusCode).toBe(404);
      });
    });
  });

  describe("getVersion", () => {
    test("status code 200 and non-empty response", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/version",
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toBeTypeOf("object");
      expect(res.json()).toHaveProperty("version");
    });
  });

  describe("listDatasets", () => {
    test("entries carry labels and submaps where defined", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/datasets",
      });
      expect(res.statusCode).toBe(200);
      const entries = res.json();

      const datasetA = entries.find(
        (e: { id: string }) => e.id === "dataset-A",
      );
      expect(datasetA).toStrictEqual({
        id: "dataset-A",
        label: "Cooperative World Map",
        submaps: [
          { key: "test-submap", title: "Test Submap" },
          // A submap without a title falls back to its key
          { key: "untitled-submap", title: "untitled-submap" },
        ],
      });

      // A dataset without submaps has no submaps property at all
      const powys = entries.find((e: { id: string }) => e.id === "powys-cym");
      expect(powys).toBeDefined();
      expect(powys).not.toHaveProperty("submaps");
    });

    test("a symlinked dataset names the dataset it points at", async (t) => {
      const res = await fastify.inject({
        method: "GET",
        url: "/datasets",
      });
      expect(res.statusCode).toBe(200);
      const entries = res.json();

      const latest = entries.find(
        (e: { id: string }) => e.id === "dataset-A-latest",
      );
      expect(latest).toMatchObject({
        id: "dataset-A-latest",
        label: "Cooperative World Map",
        aliasOf: "dataset-A",
      });

      // A dataset that is a directory has no aliasOf property at all
      const datasetA = entries.find(
        (e: { id: string }) => e.id === "dataset-A",
      );
      expect(datasetA).not.toHaveProperty("aliasOf");
    });
  });
});

describe("getDatasetAsset", () => {
  test("status code 200 and the file with its content type", async () => {
    const res = await fastify.inject({
      method: "GET",
      url: "/dataset/dataset-A/assets/markers/test-marker.svg",
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe("image/svg+xml");
    expect(res.body).toContain("<svg");
  });

  test("missing asset returns status code 404", async () => {
    const res = await fastify.inject({
      method: "GET",
      url: "/dataset/dataset-A/assets/markers/no-such-marker.png",
    });
    expect(res.statusCode).toBe(404);
  });

  // Deployments serve the API under /api (API_PATH_PREFIX), and the assets
  // route must get the prefix like the other routes
  test("is served under the API path prefix", async () => {
    const prefixed = Fastify({ querystringParser: (str) => qs.parse(str) });
    prefixed.register(fastifyPlugin, { ...opts, prefix: "/api" });

    const asset = await prefixed.inject({
      method: "GET",
      url: "/api/dataset/dataset-A/assets/markers/test-marker.svg",
    });
    expect(asset.statusCode).toBe(200);

    const about = await prefixed.inject({
      method: "GET",
      url: "/api/dataset/dataset-A/about",
    });
    expect(about.statusCode).toBe(200);
  });
});
