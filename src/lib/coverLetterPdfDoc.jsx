import React from "react";
import { Document, Page, Text, View, StyleSheet, Font } from "@react-pdf/renderer";

Font.register({
  family: "Helvetica",
  fonts: [
    { src: "Helvetica" },
    { src: "Helvetica-Bold", fontWeight: 700 },
  ],
});

const s = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 11,
    color: "#1a1a1a",
    paddingTop: 52,
    paddingBottom: 52,
    paddingHorizontal: 64,
    lineHeight: 1.6,
  },
  // First block: first line = name
  headerName: {
    fontSize: 17,
    fontWeight: 700,
    marginBottom: 3,
  },
  // First block: remaining lines = contact info
  headerContact: {
    fontSize: 9.5,
    color: "#555",
  },
  divider: {
    borderBottomWidth: 0.75,
    borderBottomColor: "#ccc",
    marginTop: 10,
    marginBottom: 18,
  },
  // Every block after the first
  para: {
    marginBottom: 10,
    textAlign: "justify",
  },
});

export default function CoverLetterDocument({ letterText }) {
  const blocks = (letterText || "")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (!blocks.length) {
    return <Document><Page size="LETTER" style={s.page}><Text> </Text></Page></Document>;
  }

  const [firstBlock, ...rest] = blocks;
  const firstLines = firstBlock.split("\n");
  const nameLine = firstLines[0] || "";
  const contactLines = firstLines.slice(1).join("\n");

  return (
    <Document>
      <Page size="LETTER" style={s.page}>
        {/* Header: first line = name, rest = contact */}
        <Text style={s.headerName}>{nameLine}</Text>
        {contactLines ? <Text style={s.headerContact}>{contactLines}</Text> : null}
        <View style={s.divider} />

        {/* All remaining blocks rendered as plain paragraphs */}
        {rest.map((block, i) => (
          <Text key={i} style={s.para}>{block}</Text>
        ))}
      </Page>
    </Document>
  );
}
