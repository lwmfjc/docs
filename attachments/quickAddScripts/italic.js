
// QuickAdd 脚本 - 切换 * 包围文本（下划线）
module.exports = async (params) => {
    const { app } = params;

    const editor = app.workspace.activeEditor?.editor;
    if (!editor) {
        console.log("没有找到活跃的编辑器");
        return;
    }

    const selection = editor.getSelection();
    if (!selection) {
        console.log("请先选择文本");
        return;
    }

    const from = editor.getCursor("from");

    // 行首标点
    const leadingPunctuation = /^[，。！？；：、,.!?;:…—～·﹏﹑﹔﹕﹖﹗＂＇"'`~\-([{<（【《「『〔〈〖〙〛［｛“‘]/;

    // 行尾标点
    const trailingPunctuation = /[，。！？；：、,.!?;:…—～·﹏﹑﹔﹕﹖﹗＂＇"'`~\-)\]}>）】》」』〕〉〗〙〛］｝”’]$/;

    const lines = selection.split("\n");

    // 判断是否已经被 * 包围
    const isWrapped = lines.every(line => {
        if (line.trim() === "") return true;
        return /^ ?\*.*\* ?$/.test(line);
    });

    let newText;

    if (isWrapped) {
        // 取消包围：逐行移除首尾空格和 *
        newText = lines.map(line => {
            if (line.trim() === "") return line;

            let content = line;

            if (content.startsWith(" *")) {
                content = content.slice(1);
            }

            if (content.endsWith(" ")) {
                content = content.slice(0, -1);
            }

            return content.slice(1, -1);
        }).join("\n");

    } else {
        // 添加包围：逐行判断行首和行尾标点
        newText = lines.map(line => {
            if (line.trim() === "") return line;

            const needLeadingSpace = leadingPunctuation.test(line);
            const needTrailingSpace = trailingPunctuation.test(line);

            return `${needLeadingSpace ? " " : ""}*${line}*${needTrailingSpace ? " " : ""}`;
        }).join("\n");
    }

    editor.replaceSelection(newText);

    // 重新选中替换后的文本
    editor.setSelection(from, {
        line: from.line + newText.split("\n").length - 1,
        ch: newText.split("\n").length === 1
            ? from.ch + newText.length
            : newText.split("\n").at(-1).length
    });

    console.log("已切换 * 包围状态");
};
