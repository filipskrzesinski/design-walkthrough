#!/usr/bin/env python3
"""Check a design walkthrough or export it as a portable HTML document."""
import argparse
import base64
from collections import Counter
import copy
import hashlib
import html
import json
import math
import mimetypes
from pathlib import Path
import re
import sys
from urllib.parse import quote

SKILL = Path(__file__).resolve().parents[1]
VIEWER = SKILL / 'assets' / 'viewer'
VERSION = '1.5.0'
SUPPORTED = ('1.0.0', '1.1.0', '1.2.0', '1.3.0', '1.3.1', '1.4.0', VERSION)
ID = re.compile(r'^[a-z][a-z0-9-]*$')

def require(condition, message):
    if not condition:
        raise ValueError(message)

def content(value, field):
    require(isinstance(value, list), f'{field} must be an array')
    for block in value:
        require(isinstance(block, str) or isinstance(block, dict) and isinstance(block.get('items'), list) and all(isinstance(item, str) for item in block['items']), f'{field} contains an invalid text block')

def finite(value):
    return type(value) in (int, float) and math.isfinite(value)

def rectangle(value, field):
    require(isinstance(value, dict) and all(finite(value.get(key)) for key in ('x', 'y', 'width', 'height')), f'{field} needs finite x, y, width, and height')
    require(value['x'] >= 0 and value['y'] >= 0 and value['width'] > 0 and value['height'] > 0, f'{field} needs nonnegative offsets and positive dimensions')

def views(value, canvas, field):
    require(isinstance(value, dict), f'{field} must be an object')
    values = [value] if 'width' in value else [value[key] for key in ('desktop', 'mobile') if key in value]
    require(values, f'{field} needs a rectangle or desktop/mobile rectangles')
    for rect in values:
        rectangle(rect, field)
        require(rect['x'] + rect['width'] <= canvas['width'] + 0.01 and rect['y'] + rect['height'] <= canvas['height'] + 0.01, f'{field} is outside its scene canvas')

def normalize(data):
    data = copy.deepcopy(data)
    if data.get('scenes'):
        require(isinstance(data['scenes'], list) and all(isinstance(scene, dict) for scene in data['scenes']), 'scenes must contain objects')
    if not data.get('scenes'):
        require(isinstance(data.get('preview'), dict) and isinstance(data.get('canvas'), dict), 'Provide canvas/preview or scenes')
        data['scenes'] = [{
            'id': 'main', 'label': data['preview'].get('label', 'Design preview'),
            'canvas': data.pop('canvas'), 'preview': data.pop('preview'),
            'baselineState': data.get('baselineState'), 'finalState': data.get('finalState')
        }]
    require(isinstance(data['scenes'], list) and data['scenes'], 'scenes must be a nonempty array')
    first = data['scenes'][0]
    data.setdefault('baselineState', first.get('baselineState'))
    data.setdefault('finalState', first.get('finalState'))
    for state in data.get('states', []):
        state.setdefault('scene', first.get('id'))
    return data

def validate(original):
    require(isinstance(original, dict), 'The manifest must be an object')
    require(original.get('schemaVersion') in SUPPORTED, 'Unsupported schemaVersion; expected ' + ', '.join(SUPPORTED))
    require(isinstance(original.get('chrome', {}), dict) and original.get('chrome', {}).get('theme', 'system') in ('system', 'light', 'dark'), 'chrome.theme must be system, light, or dark')
    require(isinstance(original.get('title'), str) and original['title'].strip(), 'A title is required')
    content(original.get('intro'), 'intro')
    require(isinstance(original.get('states'), list) and len(original['states']) >= 2, 'Provide at least two design states')
    require(isinstance(original.get('steps'), list) and original['steps'], 'Provide at least one decision step')
    data = normalize(original)
    states, steps, scenes = data['states'], data['steps'], data['scenes']
    for records, name in ((states, 'state'), (steps, 'step'), (scenes, 'scene')):
        require(all(isinstance(item, dict) for item in records), f'Every {name} must be an object')
        ids = [item.get('id') for item in records]
        require(all(isinstance(value, str) and ID.fullmatch(value) for value in ids), f'Every {name} needs a lowercase hyphenated id')
        require(len(ids) == len(set(ids)), f'Duplicate {name} id')
    state_map = {state['id']: state for state in states}
    scene_map = {scene['id']: scene for scene in scenes}
    for scene in scenes:
        canvas = scene.get('canvas', {})
        for key in ('width', 'height'):
            require(finite(canvas.get(key)) and canvas[key] > 0, f"{scene['id']}.canvas.{key} must be positive and finite")
        for key in ('maxScale', 'minTextSize'):
            if key in canvas:
                require(finite(canvas[key]) and canvas[key] > 0, f'canvas.{key} must be positive and finite')
        require(isinstance(scene.get('label'), str), 'Every scene needs a label')
        preview = scene.get('preview', {})
        require(preview.get('type') in ('html', 'images'), 'preview.type must be html or images')
        if preview['type'] == 'html':
            require(isinstance(preview.get('file'), str), 'HTML preview needs a local file')
        if 'openHref' in preview:
            require(preview['openHref'] is False or isinstance(preview['openHref'], str), 'preview.openHref must be a URL/path or false')
        require(isinstance(preview.get('defaults', {}), dict), 'preview.defaults must be an object')
        if scene.get('view'):
            views(scene['view'], canvas, 'scene.view')
        for key in ('baselineState', 'finalState'):
            require(scene.get(key) in state_map and state_map[scene[key]]['scene'] == scene['id'], f'{scene["id"]}.{key} must reference a state in its scene')
    for key in ('baselineState', 'finalState'):
        require(data.get(key) in state_map, f'{key} must reference a known state')
    for state in states:
        require(state['scene'] in scene_map, 'State references an unknown scene')
        require(isinstance(state.get('label'), str), 'Every state needs an accessible label')
        preview = scene_map[state['scene']]['preview']
        defaults = preview.get('defaults', {})
        values = state.get('values', {})
        require(isinstance(values, dict), 'state.values must be an object')
        require(set(values) <= set(defaults), f"State {state['id']} uses a value without a reset default")
        for key, value in {**defaults, **values}.items():
            require(re.fullmatch(r'--[a-z][a-z0-9-]*', key) and type(value) in (str, int, float) and not (type(value) is float and not math.isfinite(value)), 'Preview values must be CSS custom properties with finite numbers or strings')
        if preview['type'] == 'images':
            require(isinstance(state.get('file'), str) and state.get('kind', 'image') in ('image', 'video'), 'Each image/video state needs a local file and a valid kind')
    sources = data.get('provenance', {}).get('sources', [])
    require(isinstance(sources, list) and all(isinstance(source, dict) for source in sources), 'provenance.sources must be an array of objects')
    require(all(isinstance(source.get('id'), str) for source in sources), 'Each provenance source needs an id')
    require(len({source['id'] for source in sources}) == len(sources), 'Duplicate provenance source id')
    require(all(source.get('author', 'unknown') in ('human', 'agent', 'unknown') for source in sources), 'Source author must be human, agent, or unknown')
    source_ids = {source.get('id') for source in sources}
    for step in steps:
        require(isinstance(step.get('section'), str) and step['section'], 'Every step needs a section')
        content(step.get('body'), f"steps.{step['id']}.body")
        require(('state' in step) != ('comparison' in step), 'Each step needs exactly one of state or comparison')
        if 'comparison' in step:
            require(isinstance(step['comparison'], dict) and set(step['comparison']) == {'before', 'after'}, 'Comparison needs before and after state ids')
            references = list(step['comparison'].values())
        else:
            references = [step['state']]
        if step.get('from'):
            references.append(step['from'])
        require(all(value in state_map for value in references), 'Step references an unknown state')
        require(step.get('origin', 'observed') in ('observed', 'recorded', 'inferred', 'illustrative'), 'Invalid step origin')
        if step.get('view'):
            for reference in references:
                views(step['view'], scene_map[state_map[reference]['scene']]['canvas'], 'step.view')
        for key in ('focus', 'beforeFocus'):
            require(isinstance(step.get(key, []), list), 'Focus targets must be an array')
            for mark in step.get(key, []):
                require(('target' in mark) != ('rect' in mark), 'A focus mark needs exactly one target or rect')
                require(mark.get('kind', 'box') in ('box', 'vline', 'hline'), 'Unknown focus kind')
                if 'target' in mark:
                    require(isinstance(mark['target'], str), 'Focus target must be a string')
                if 'rect' in mark:
                    rectangle(mark['rect'], 'Focus rectangle')
        for note in step.get('evidence', []):
            require(isinstance(note.get('note'), str), 'Evidence needs a note')
        require(all(value in source_ids for value in step.get('sources', [])), 'Step references an unknown provenance source')
        for claim in step.get('claims', {}).values():
            require(claim.get('status') in ('observed', 'recorded', 'inferred', 'illustrative'), 'Claim needs a valid status')
            require(claim.get('author', 'unknown') in ('human', 'agent', 'unknown'), 'Claim author must be human, agent, or unknown')
            if claim.get('source'):
                require(claim['source'] in source_ids, 'Claim references an unknown source')
    links = ([data['back']] if data.get('back') else []) + data.get('related', []) + [note for step in steps for note in step.get('evidence', []) if note.get('href')] + [source for source in sources if source.get('href')] + [{'href': scene['preview']['openHref']} for scene in scenes if scene['preview'].get('openHref')]
    for link in links:
        require(isinstance(link.get('href'), str) and not re.match(r'\s*(javascript|data|vbscript):', link['href'], re.I), 'Unsafe navigation URL')
    return data

def word_count(blocks):
    text = ' '.join(block if isinstance(block, str) else ' '.join(block['items']) for block in blocks)
    return len(re.findall(r"\b[\w]+(?:[-'’][\w]+)*\b", text))

def warnings_for(data):
    warnings = []
    def warn(code, message, subject=None):
        warnings.append({'code': code, 'subject': subject, 'message': message})
    if word_count(data['intro']) > 90:
        warn('long-intro', 'Keep task context in the intro; move revision and capture details to provenance.')
    if len(data['steps']) > 10:
        warn('many-steps', 'Review the grouping. Keep separate steps when they answer different design questions.')
    for step in data['steps']:
        count = word_count(step['body'])
        if count > 45:
            warn('long-copy', f'{count} words. Aim for one decision and one useful reason, usually 20–40 words.', step['id'])
    notes = Counter(note['note'].strip() for step in data['steps'] for note in step.get('evidence', []))
    if any(count > 1 for count in notes.values()):
        warn('repeated-evidence', 'Move shared capture and revision notes into manifest provenance.')
    for scene in data['scenes']:
        if scene['preview']['type'] == 'images' and not scene['preview'].get('reason'):
            warn('image-preview', 'Prefer source-matched HTML when practical. Record why captures are the more faithful choice here.', scene['id'])
        if scene['canvas']['width'] / scene['canvas']['height'] < 0.6:
            relevant = [step for step in data['steps'] if any(state['scene'] == scene['id'] and state['id'] in ([step.get('state')] + list(step.get('comparison', {}).values())) for state in data['states'])]
            if any(not (step.get('view', scene.get('view', {})).get('mobile') or step.get('view', scene.get('view', {})).get('width')) for step in relevant):
                warn('portrait-fit', 'A full portrait screen will be small in the mobile stage. Add a mobile detail view; keep Full view and Expand available.', scene['id'])
    return warnings

def local_file(root, name, base=None):
    require(not re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*:', name) and not name.startswith('//'), f'Resource must be local: {name}')
    path = ((base or root) / name).resolve()
    require(path.is_relative_to(root.resolve()), f'Resource escapes the input directory: {name}')
    require(path.is_file(), f'Missing local asset: {name}')
    return path

def data_uri(path):
    mime = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
    return f'data:{mime};base64,' + base64.b64encode(path.read_bytes()).decode()

def resource(path, embed):
    return data_uri(path) if embed else 'data:application/octet-stream;base64,'

def inline_css(css, root, base=None, embed=True):
    require('@import' not in css, 'Bundle CSS imports into the preview first')
    def replace(match):
        name = match.group(1).strip().strip('"\'')
        if name.startswith(('data:', '#')):
            return match.group(0)
        return 'url("' + resource(local_file(root, name, base), embed) + '")'
    return re.sub(r'url\(([^)]+)\)', replace, css)

def inline_document(path, root, embed=True, with_bridge=True):
    document = path.read_text()
    require(not re.search(r'\bsrcset\s*=|<iframe\b|\btype=["\']module', document, re.I), 'Use one self-contained classic-script preview; bundle modules and nested frames first')
    def script(match):
        source = local_file(root, match.group(2), path.parent).read_text()
        require(not re.search(r'\bimport\s*\(', source), 'Bundle dynamic imports first')
        return '<script>' + source.replace('</script', '<\\/script') + '</script>'
    document = re.sub(r'<script\b[^>]*\bsrc=(["\'])(.*?)\1[^>]*>\s*</script>', script, document, flags=re.I)
    def stylesheet(match):
        source = local_file(root, match.group(2), path.parent)
        return '<style>' + inline_css(source.read_text(), root, source.parent, embed) + '</style>'
    document = re.sub(r'<link\b[^>]*href=(["\'])(.*?)\1[^>]*>', stylesheet, document, flags=re.I)
    def source(match):
        name = match.group(2)
        return match.group(0) if name.startswith('data:') else 'src=' + match.group(1) + resource(local_file(root, name, path.parent), embed) + match.group(1)
    document = re.sub(r'\bsrc=(["\'])(.*?)\1', source, document, flags=re.I)
    document = re.sub(r'<style\b[^>]*>(.*?)</style>', lambda match: '<style>' + inline_css(match.group(1), root, path.parent, embed) + '</style>', document, flags=re.I | re.S)
    if not embed or not with_bridge:
        return document
    return attach_bridge(document)

def attach_bridge(document):
    bridge = '<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}html:is(.reduce-motion,.no-transition) *,html:is(.reduce-motion,.no-transition) *::before,html:is(.reduce-motion,.no-transition) *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}</style><script>' + (VIEWER / 'bridge.js').read_text() + '</script>'
    return re.sub(r'</body>', lambda match: bridge + '</body>', document, count=1, flags=re.I) if re.search(r'</body>', document, re.I) else document + bridge

def prepare(input_path, embed):
    path = Path(input_path).resolve()
    original = path.read_bytes()
    data = validate(json.loads(original))
    for scene in data['scenes']:
        preview = scene['preview']
        if preview['type'] == 'html':
            document = inline_document(local_file(path.parent, preview['file']), path.parent, embed, with_bridge=False)
            preview['document'] = attach_bridge(document) if embed else document
            if embed:
                preview['_standaloneDocument'] = document
                preview['_sourcePath'] = str(local_file(path.parent, preview['file']))
                del preview['file']
    for state in data['states']:
        scene = next(scene for scene in data['scenes'] if scene['id'] == state['scene'])
        if scene['preview']['type'] == 'images':
            media = local_file(path.parent, state['file'])
            if embed:
                state['src'] = data_uri(media)
                del state['file']
    return data, original

def check(input_path):
    data, _ = prepare(input_path, False)
    return {'valid': True, 'checks': {'static': 'passed', 'rendered': 'not-run'}, 'scenes': len(data['scenes']), 'steps': len(data['steps']), 'warnings': warnings_for(data)}

def script_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')

def standalone_document(document, scene, states):
    data = {'label': scene['label'], 'finalState': scene['finalState'], 'defaults': scene['preview'].get('defaults', {}), 'states': states}
    policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"
    head = '<meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="' + policy + '"><meta name="design-walkthrough-canvas" content="' + str(scene['canvas']['width']) + 'x' + str(scene['canvas']['height']) + '">'
    reset = '<style>html,body{margin:0;width:100%;height:100%}html.reduce-motion *,html.reduce-motion *::before,html.reduce-motion *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}</style>'
    body = reset + '<script id="design-state-data" type="application/json">' + script_json(data) + '</script><script>' + (VIEWER / 'standalone.js').read_text() + '</script>'
    document = re.sub(r'<head\b[^>]*>', lambda match: match.group(0) + head, document, count=1, flags=re.I) if re.search(r'<head\b', document, re.I) else head + document
    return re.sub(r'</body>', lambda match: body + '</body>', document, count=1, flags=re.I) if re.search(r'</body>', document, re.I) else document + body

def build(input_path, output_path=None):
    data, original = prepare(input_path, True)
    full_designs = {}
    sources = {scene['preview'].get('_sourcePath') for scene in data['scenes']}
    if output_path:
        require(str(Path(output_path).resolve()) not in sources and Path(output_path).resolve() != Path(input_path).resolve(), 'Export would overwrite source input')
    for scene in data['scenes']:
        preview = scene['preview']
        document = preview.pop('_standaloneDocument', None)
        preview.pop('_sourcePath', None)
        if output_path and document is not None and 'openHref' not in preview:
            output = Path(output_path).resolve()
            directory = output.parent / (output.stem + '.designs')
            design = directory / (scene['id'] + '.html')
            require(str(design) not in sources, 'Standalone export would overwrite source input')
            directory.mkdir(parents=True, exist_ok=True)
            design.write_text(standalone_document(document, scene, [state for state in data['states'] if state['scene'] == scene['id']]))
            relative = str(design.relative_to(output.parent))
            full_designs[relative] = hashlib.sha256(design.read_bytes()).hexdigest()
            preview['openHref'] = quote(output.stem + '.designs', safe='') + '/' + scene['id'] + '.html'
            preview['openStateLinks'] = True
    has_html = any(scene['preview']['type'] == 'html' for scene in data['scenes'])
    runtime = ['model.js'] + (['html-preview.js'] if has_html else []) + ['viewer.js']
    files = [VIEWER / name for name in runtime] + [VIEWER / 'tokens.css', VIEWER / 'viewer.css', VIEWER / 'fonts/inter-variable.woff2', VIEWER / 'fonts/Inter-OFL.txt']
    if has_html:
        files.append(VIEWER / 'bridge.js')
        files.append(VIEWER / 'standalone.js')
    renderer_hash = hashlib.sha256(b''.join(path.read_bytes() for path in files)).hexdigest()
    data['build'] = {'viewerVersion': VERSION, 'rendererSha256': renderer_hash, 'inputSha256': hashlib.sha256(original).hexdigest(), 'sourceFile': Path(input_path).name}
    css = inline_css((VIEWER / 'tokens.css').read_text() + '\n' + (VIEWER / 'viewer.css').read_text(), VIEWER)
    payload = script_json(data)
    js = '\n'.join((VIEWER / name).read_text() for name in runtime)
    require('</script' not in js.lower(), 'Viewer script contains an unsafe HTML terminator')
    policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; frame-src 'self' data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'"
    page = ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            + '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><title>' + html.escape(data['title']) + '</title><style>' + css
            + '</style><script type="application/json" id="font-license">' + script_json({'Inter': (VIEWER / 'fonts/Inter-OFL.txt').read_text()}) + '</script></head><body><a class="skip-link" href="#story">Skip to explanation</a><div id="walkthrough"></div><script id="walkthrough-data" type="application/json">'
            + payload + '</script><script>' + js + '</script></body></html>')
    if output_path:
        output = Path(output_path).resolve()
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(page)
        output.with_suffix('.lock.json').write_text(json.dumps({**data['build'], 'outputSha256': hashlib.sha256(page.encode()).hexdigest(), 'artifact': output.name, 'fullDesigns': full_designs}, indent=2) + '\n')
    return page

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--output', '-o', type=Path)
    parser.add_argument('--check', action='store_true', help='Check data and paths without encoding media or exporting HTML')
    parser.add_argument('--json', action='store_true', help='Print the check report as JSON')
    args = parser.parse_args()
    require(args.check or args.output, 'Pass --output or --check')
    report = check(args.input)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        for warning in report['warnings']:
            print(f"Warning [{warning['code']}] {warning.get('subject') or ''}: {warning['message']}", file=sys.stderr)
    if not args.check:
        build(args.input, args.output)
    if not args.json:
        print('Validated manifest and local resources; browser checks not run' if args.check else str(args.output.resolve()))

if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, json.JSONDecodeError) as cause:
        print(f'Build failed: {cause}', file=sys.stderr)
        sys.exit(1)
