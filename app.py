import xml.etree.ElementTree as ET
import requests
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
    except Exception as e:
        return {"error": f"Failed to fetch release notes feed: {str(e)}"}

    try:
        xml_data = response.content
        root = ET.fromstring(xml_data)
        
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        entries = []
        
        for entry in root.findall("atom:entry", ns):
            title = entry.find("atom:title", ns)
            title_text = title.text if title is not None else ""
            
            updated = entry.find("atom:updated", ns)
            updated_text = updated.text if updated is not None else ""
            
            link = entry.find("atom:link[@rel='alternate']", ns)
            if link is None:
                link = entry.find("atom:link", ns)
            link_href = link.attrib.get("href", "") if link is not None else ""
            
            content = entry.find("atom:content", ns)
            content_html = content.text if content is not None else ""
            
            soup = BeautifulSoup(content_html, "html.parser")
            
            items = []
            current_type = "Update"
            current_html = []
            
            for element in soup.contents:
                if element.name == "h3":
                    desc_str = "".join(str(e) for e in current_html).strip()
                    if desc_str:
                        items.append({
                            "type": current_type,
                            "description": desc_str
                        })
                    current_type = element.get_text().strip()
                    current_html = []
                else:
                    current_html.append(element)
            
            desc_str = "".join(str(e) for e in current_html).strip()
            if desc_str:
                items.append({
                    "type": current_type,
                    "description": desc_str
                })
                
            entries.append({
                "date": title_text,
                "updated": updated_text,
                "link": link_href,
                "items": items
            })
            
        return {"entries": entries}
    except ET.ParseError as pe:
        return {"error": f"XML parse error: {str(pe)}"}
    except Exception as e:
        return {"error": f"Failed to parse release notes: {str(e)}"}

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/release-notes")
def get_release_notes():
    data = fetch_and_parse_feed()
    return jsonify(data)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5002, debug=True)
