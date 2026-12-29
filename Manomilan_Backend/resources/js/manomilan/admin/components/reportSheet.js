const text = (value) =>
    Array.isArray(value)
        ? value.map(text).join(", ")
        : value?.upload
          ? "Attachment"
          : value && typeof value === "object"
            ? JSON.stringify(value)
            : String(value ?? "");
export function reportSheet(rows, form) {
    const fields = new Map();
    if (form)
        for (const row of rows)
            for (const id of Object.keys({ ...row.labels, ...row.answers })) {
                const label = row.labels?.[id] || id;
                fields.set(JSON.stringify([id, label]), { id, label });
            }
    const questions = [...fields.values()];
    const headers = form
        ? [
              "ID",
              "Member ID",
              "Name",
              "Submitted at",
              "Form",
              "Version",
              "Status",
              "Remarks",
              "Amount",
              "Reference",
              "Source",
              ...questions.map(({ id, label }) =>
                  questions.filter((q) => q.label === label).length > 1
                      ? label + " (" + id + ")"
                      : label,
              ),
          ]
        : ["Member ID", "Name", "Read", "Acknowledged", "Push"];
    const widths = form
        ? [11, 16, 29, 32, 34, 13, 23, 35, 17, 25, 24]
        : [16, 30, 28, 28, 25];
    const columns = headers.map((h, i) => ({
        width: widths[i] ?? Math.min(52, Math.max(24, h.length + 7)),
    }));
    const values = rows.map((r) =>
        form
            ? [
                  r.id,
                  r.user_id,
                  r.name,
                  r.submitted_at,
                  r.title,
                  r.version,
                  r.status,
                  r.remarks,
                  r.amount,
                  r.payment_ref,
                  r.source,
                  ...questions.map(({ id, label }) =>
                      (r.labels?.[id] || id) === label ? r.answers?.[id] : null,
                  ),
              ]
            : [r.user_id, r.name, r.read_at, r.ack_at, r.push],
    );
    const data = [headers, ...values].map((row, index) => {
        const height = Math.min(
            405,
            Math.max(
                index ? 28 : 36,
                ...row.map(
                    (v, i) =>
                        text(v)
                            .split("\n")
                            .reduce(
                                (sum, line) =>
                                    sum +
                                    Math.max(
                                        1,
                                        Math.ceil(
                                            line.length /
                                                (columns[i].width - 5),
                                        ),
                                    ),
                                0,
                            ) *
                            17 +
                        10,
                ),
            ),
        );
        return row.map((v, i) => {
            const numeric =
                index > 0 &&
                typeof v === "number" &&
                Number.isFinite(v) &&
                String(v).length <= 15;
            const style =
                index === 0
                    ? {
                          backgroundColor: i >= 10 ? "#6641A6" : "#900044",
                          textColor: "#FFFFFF",
                          fontWeight: "bold",
                      }
                    : {
                          backgroundColor: index % 2 ? "#FFFFFF" : "#FFF1F6",
                          textColor: "#26223E",
                      };
            if (form && index && i === 6) {
                const [backgroundColor, textColor] = {
                    approved: ["#DCFCE7", "#166534"],
                    rejected: ["#FFE4E6", "#9F1239"],
                }[v] || ["#FFF1CC", "#92400E"];
                Object.assign(style, {
                    backgroundColor,
                    textColor,
                    fontWeight: "bold",
                });
            }
            return {
                ...style,
                type: numeric ? Number : String,
                value: numeric ? v : text(v),
                fontSize: 11,
                height,
                alignVertical: "center",
                wrap: true,
                bottomBorderColor: "#ECDDE5",
                bottomBorderStyle: "thin",
            };
        });
    });
    return {
        data,
        columns,
        stickyRowsCount: 1,
        autoFilter: {
            from: { row: 1, column: 1 },
            to: { row: data.length, column: columns.length },
        },
        showGridLines: false,
        orientation: "landscape",
        sheet: form ? "Responses" : "Activity",
    };
}
