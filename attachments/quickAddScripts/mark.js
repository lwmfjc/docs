// QuickAdd 脚本 - 切换 == 包围文本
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

    // 获取选区位置
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");

    let newText;

    // 判断是否已经被 == 包围
    if (/^==[\s\S]*== $/.test(selection)) {
        // 取消包围
        newText = selection.slice(2, -3);
    } else {
        // 添加包围和末尾空格
        newText = `==${selection}== `;
    }

    editor.replaceSelection(newText);

    // 重新选中替换后的文本
    const newTo = {
        line: from.line,
        ch: from.ch + newText.length
    };

    editor.setSelection(from, newTo);

    console.log("已切换 == 包围状态");
};