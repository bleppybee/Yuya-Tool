import os
import re
import html
import argparse
import urllib.parse
from bs4 import BeautifulSoup

IN_PATH = r"d:\Discord\all_html_combined_part1.txt"
OUT_PATH = r"d:\Discord\all_html_combined_part1_script.txt"
INDENT = "  "

pattern = re.compile(r"<!--\s*===== FILE:\s*(.*?)\s*=====\s*-->")

def scene_name(file_path: str, soup: BeautifulSoup) -> str:
    if soup.title and soup.title.string:
        title = soup.title.string.strip()
        if title:
            return title
    base = os.path.basename(file_path).strip()
    base = re.sub(r"\s*\[[^\]]+\]\.html$", "", base, flags=re.IGNORECASE)
    base = re.sub(r"\.html$", "", base, flags=re.IGNORECASE)
    return base or file_path or "Scene"

def normalize_lines(text: str):
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in text.split("\n")]
    while lines and lines[0].strip() == "":
        lines.pop(0)
    while lines and lines[-1].strip() == "":
        lines.pop()
    return lines

def extract_text_from(elem):
    # drop edited markers
    for edited in elem.select(".chatlog__edited-timestamp"):
        edited.decompose()
    # replace emoji images with their alt text
    for img in elem.select("img.chatlog__emoji"):
        alt = img.get("alt") or ""
        img.replace_with(alt)
    # preserve line breaks for <br> without inserting breaks between inline tags
    for br in elem.find_all("br"):
        br.replace_with("\n")
    text = elem.get_text(separator="", strip=False)
    return html.unescape(text)

def extract_attachments(container):
    lines = []
    # generic file names
    for name_div in container.select(".chatlog__attachment-generic-name"):
        name = name_div.get_text(" ", strip=True)
        if name:
            label = f"[Attachment: {name}]"
            if label not in lines:
                lines.append(label)
    # attachment links
    for link in container.select(".chatlog__attachment a[href]"):
        href = link.get("href", "").strip()
        if not href:
            continue
        name = link.get_text(" ", strip=True)
        if not name:
            name = os.path.basename(urllib.parse.urlparse(href).path)
        label = f"[Attachment: {name}]" if name else f"[Attachment: {href}]"
        if label not in lines:
            lines.append(label)
    # stickers
    for sticker in container.select(".chatlog__sticker"):
        alt = (sticker.get("alt") or "").strip()
        label = f"[Sticker: {alt}]" if alt else "[Sticker]"
        if label not in lines:
            lines.append(label)
    # embeds
    for embed in container.select(".chatlog__embed"):
        title = embed.select_one(".chatlog__embed-title")
        desc = embed.select_one(".chatlog__embed-description")
        parts = []
        if title:
            t = title.get_text(" ", strip=True)
            if t:
                parts.append(t)
        if desc:
            d = desc.get_text(" ", strip=True)
            if d:
                parts.append(d)
        if parts:
            label = "[Embed: " + " - ".join(parts) + "]"
        else:
            label = "[Embed]"
        if label not in lines:
            lines.append(label)
    return lines

def process(in_path: str, out_path: str, indent: str):
    with open(in_path, "r", encoding="utf-8", errors="ignore") as f:
        text = f.read()

    parts = pattern.split(text)

    if len(parts) < 3:
        scenes = [("", text)]
    else:
        scenes = []
        for i in range(1, len(parts), 2):
            file_path = parts[i].strip()
            html_chunk = parts[i + 1]
            scenes.append((file_path, html_chunk))

    scene_count = 0
    message_count = 0
    line_count = 0

    with open(out_path, "w", encoding="utf-8", newline="\n") as out:
        first_scene = True
        for file_path, html_chunk in scenes:
            soup = BeautifulSoup(html_chunk, "html.parser")
            title = scene_name(file_path, soup)

            if not first_scene:
                out.write("\n")
            first_scene = False

            out.write(f"SCENE: {title}\n")
            scene_count += 1

            for container in soup.select(".chatlog__message-container"):
                lines = []

                for elem in container.select(".chatlog__content, .chatlog__forwarded-content, .chatlog__system-notification-content"):
                    text = extract_text_from(elem)
                    lines.extend(normalize_lines(text))

                lines.extend(extract_attachments(container))

                if not lines:
                    continue

                for line in lines:
                    out.write(f"{indent}{line}\n")
                    line_count += 1
                message_count += 1

    print(f"Wrote {scene_count} scenes, {message_count} messages, {line_count} lines to {out_path}")


def main():
    parser = argparse.ArgumentParser(description="Convert Discord HTML export to a plain script.")
    parser.add_argument("in_path", nargs="?", default=IN_PATH, help="Input combined HTML file")
    parser.add_argument("out_path", nargs="?", default="", help="Output script file")
    parser.add_argument("--indent", default=INDENT, help="Indent string for lines")
    args = parser.parse_args()

    in_path = args.in_path
    out_path = args.out_path or f"{os.path.splitext(in_path)[0]}_script.txt"
    process(in_path, out_path, args.indent)


if __name__ == "__main__":
    main()