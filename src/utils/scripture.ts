import * as cheerio from "cheerio";
import { ScriptureData } from "@/types";
import { fetchContent, makeResourceUrl } from "./api";
import { queryBetweenIds } from "./dom";
import { ParagraphKind, parseURL, ResourceKind } from "./url";

export async function fetchScripture(_url: string): Promise<ScriptureData> {
    const url = parseURL(_url);
    if (url.kind !== ResourceKind.Scriptures)
        throw new Error(
            `The url ${url.fullPath} does not point to a scripture. Aborting.`,
        );

    const resourceUrl = makeResourceUrl(url);

    // request to API
    const { headline, body } = await fetchContent(resourceUrl);

    const $ = cheerio.load(body);
    const nativeBookTitle = headline;
    // headline is "<book> <chapter>", e.g. "1 Nephi 3" or "니파이전서 3"
    const lastSpace = nativeBookTitle.lastIndexOf(" ");
    const book = nativeBookTitle.slice(0, lastSpace);
    const chapter = Number(nativeBookTitle.slice(lastSpace + 1));

    const verses = url.paragraphs.flatMap((p) => {
        if (p.kind === ParagraphKind.Single) {
            return [$(`#${p.id}`).text().trim()];
        } else if (p.kind === ParagraphKind.Range) {
            // since right here we're only dealing with scripture, we can
            // take advantage of the fact that the id is p<n> where <n> is a number,
            // but we just use queryBetweenIds, a more generic solution
            return queryBetweenIds($, p.start, p.end).map((e) =>
                e.text().trim(),
            );
        } else {
            return [];
        }
    });

    return {
        book,
        chapter,
        verses,
        nativeBookTitle,
    };
}
