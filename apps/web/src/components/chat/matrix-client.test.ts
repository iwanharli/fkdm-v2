import { describe, expect, it } from "vitest";
import { applyChange, localpart, stripReplyFallback, toMessage } from "./matrix-client";

const ev = (content: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  event_id: "$e1",
  type: "m.room.message",
  sender: "@31.74.0001:srv",
  origin_server_ts: 1,
  content,
  ...extra,
});

describe("matrix messages", () => {
  it("drops the quoted original of a reply", () => {
    expect(stripReplyFallback("> <@a:srv> halo\n> baris dua\n\nbalasan")).toBe("balasan");
    expect(stripReplyFallback("tanpa kutipan")).toBe("tanpa kutipan");
  });

  it("reads text, image, reply and deleted messages", () => {
    expect(toMessage(ev({ msgtype: "m.text", body: "halo" }))).toMatchObject({
      kind: "text",
      body: "halo",
    });
    expect(
      toMessage(
        ev({ msgtype: "m.image", body: "a.jpg", url: "mxc://srv/x", info: { w: 4, h: 3 } }),
      ),
    ).toMatchObject({ kind: "image", image: { mxc: "mxc://srv/x", w: 4, h: 3 } });
    expect(
      toMessage(
        ev({
          msgtype: "m.text",
          body: "> <@a:srv> asal\n\njawab",
          "m.relates_to": { "m.in_reply_to": { event_id: "$asal" } },
        }),
      ),
    ).toMatchObject({ body: "jawab", replyTo: "$asal" });
    expect(toMessage(ev({}, { unsigned: { redacted_because: {} } }))).toMatchObject({
      kind: "deleted",
    });
  });

  it("skips edits and other event types", () => {
    expect(
      toMessage(
        ev({
          msgtype: "m.text",
          body: "* baru",
          "m.relates_to": { rel_type: "m.replace", event_id: "$e0" },
        }),
      ),
    ).toBeNull();
    expect(toMessage({ ...ev({}), type: "m.room.member" })).toBeNull();
  });

  it("shows the member code when the name is unknown", () => {
    expect(localpart("@31.74.0001:fkdmjakarta")).toBe("31.74.0001");
  });
});

describe("edits, reactions and deletions", () => {
  const msg = { id: "$m", sender: "@a:s", ts: 1, kind: "text" as const, body: "lama" };
  const base = { messages: [msg], reactions: {} };
  const event = (
    type: string,
    content: Record<string, unknown>,
    extra: Record<string, unknown> = {},
  ) => ({
    event_id: "$x",
    type,
    sender: "@a:s",
    origin_server_ts: 2,
    content,
    ...extra,
  });

  it("applies an edit by the same sender only", () => {
    const edit = event("m.room.message", {
      body: "* baru",
      "m.new_content": { body: "baru" },
      "m.relates_to": { rel_type: "m.replace", event_id: "$m" },
    });
    expect(applyChange(base, edit).messages[0]).toMatchObject({ body: "baru", edited: true });
    expect(applyChange(base, { ...edit, sender: "@b:s" }).messages[0]?.body).toBe("lama");
  });

  it("adds a reaction once per person and takes it back on redaction", () => {
    const react = event("m.reaction", {
      "m.relates_to": { rel_type: "m.annotation", event_id: "$m", key: "👍" },
    });
    const once = applyChange(applyChange(base, react), { ...react, event_id: "$y" });
    expect(once.reactions.$m?.["👍"]).toHaveLength(1);
    const back = applyChange(
      once,
      event("m.room.redaction", {}, { redacts: "$x", event_id: "$r" }),
    );
    expect(back.reactions.$m?.["👍"]).toBeUndefined();
    expect(back.messages[0]?.kind).toBe("text");
  });

  it("marks a redacted message deleted", () => {
    const gone = applyChange(
      base,
      event("m.room.redaction", {}, { redacts: "$m", event_id: "$r" }),
    );
    expect(gone.messages[0]).toMatchObject({ kind: "deleted", body: "" });
  });
});

describe("voice notes and shared reports", () => {
  it("reads a voice note with its waveform scaled to 0–1", () => {
    const m = toMessage(
      ev({
        msgtype: "m.audio",
        body: "Pesan suara",
        url: "mxc://srv/v",
        info: { duration: 4200, mimetype: "audio/webm" },
        "org.matrix.msc1767.audio": { duration: 4200, waveform: [0, 512, 1024] },
      }),
    );
    expect(m).toMatchObject({
      kind: "audio",
      audio: { mxc: "mxc://srv/v", duration: 4200, waveform: [0, 0.5, 1] },
    });
  });

  it("reads a shared report card", () => {
    const m = toMessage(
      ev({
        msgtype: "m.text",
        body: "Laporan LK-1: Banjir",
        "id.fkdm.report": { code: "LK-1", title: "Banjir", status: "accepted" },
      }),
    );
    // Only the code is trusted; the card is fetched from FKDM per viewer.
    expect(m?.report).toEqual({ code: "LK-1" });
  });
});
