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

    // 获取选区起始位置
    const from = editor.getCursor("from");

    let newText;

    // 判断是否已经被 * 包围
    if (/^\*[\s\S]*\* ?$/.test(selection)) {

        // 先移除末尾空格
        let content = selection;

        if (content.endsWith(" ")) {
            content = content.slice(0, -1);
        }

        // 再移除两侧的 *
        newText = content.slice(1, -1);

    } else {
        // 判断最后一个字符是否为标点符号
        const needSpace = /[，。！？；：、,.!?;:…—～·﹏﹑﹔﹕﹖﹗＂＇"'`~\-)\]}>）】》」』〕〉〗〙〛］｝”’」』]$/.test(selection);

        newText = `*${selection}*${needSpace ? " " : ""}`;
    }

    // 替换选中文本
    editor.replaceSelection(newText);

    // 重新选中替换后的文本
    editor.setSelection(from, {
        line: from.line,
        ch: from.ch + newText.length
    });

    console.log("已切换 * 包围状态");
};