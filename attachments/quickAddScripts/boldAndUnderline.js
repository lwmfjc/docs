
// QuickAdd 脚本 - 添加星号包围文本（支持多行）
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

    // 处理单行文本
	const wrapText = (text) => {
	    // 空行不添加星号（包括只有空格或 Tab 的行）
	    if (/^[ \t]*$/.test(text)) return text;

	    // 匹配前导空格和尾随空格
	    const leadingSpaces = text.match(/^[ \t]*/)[0];
	    const trailingSpaces = text.match(/[ \t]*$/)[0];

	    const content = text.slice(
	        leadingSpaces.length,
	        text.length - trailingSpaces.length
	    );

    return `${leadingSpaces}***${content}***${trailingSpaces}`;
};



    // 逐行处理，保留换行符
    const newText = selection
        .split(/(\r?\n)/)
        .map(line => {
            if (/^\r?\n$/.test(line)) return line;
            return wrapText(line);
        })
        .join("");

    editor.replaceSelection(newText);

    console.log("已成功添加星号包围文本");
};
