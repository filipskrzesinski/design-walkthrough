import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('walkthrough_build',ROOT/'scripts/build.py')
builder=importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

class BuildTests(unittest.TestCase):
    def fixture(self):
        return json.loads((ROOT/'examples/planner.json').read_text())

    def test_every_example_exports_without_network_assets(self):
        for path in (ROOT/'examples').glob('*.json'):
            page=builder.build(path)
            self.assertIn('data:font/woff2;base64,',page)
            self.assertIn('connect-src \'none\'',page)
            self.assertNotIn('src="http',page)
            self.assertNotIn('src="planner.html',page)

    def test_bad_state_reference_fails(self):
        data=self.fixture();data['steps'][0]['state']='unknown'
        with self.assertRaisesRegex(ValueError,'unknown state'):builder.validate(data)

    def test_later_variable_cannot_leak_into_an_earlier_state(self):
        data=self.fixture();data['states'][-1]['values']['--unregistered']=1
        with self.assertRaisesRegex(ValueError,'reset default'):builder.validate(data)

    def test_external_and_escaping_resources_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            for path in ('https://example.com/picture.png','../outside.txt'):
                with self.assertRaises(ValueError):builder.local_file(Path(directory),path)

    def test_images_are_embedded_and_script_terminators_remain_text(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'capture.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
            data={'schemaVersion':'1.0.0','title':'Example </script><script>bad()</script>','intro':['Context'], 'canvas':{'width':100,'height':100},'preview':{'type':'images'},'baselineState':'a','finalState':'b','states':[{'id':'a','label':'Original','file':'capture.svg'},{'id':'b','label':'Final','file':'capture.svg'}],'steps':[{'id':'compare','section':'Summary','body':['Result'],'comparison':{'before':'a','after':'b'}}]}
            path=root/'input.json';path.write_text(json.dumps(data));output=root/'result.html'
            page=builder.build(path,output)
            self.assertIn('data:image/svg+xml;base64,',page)
            self.assertIn('\\u003c/script\\u003e',page)
            self.assertNotIn('<script>bad()',page)
            lock=json.loads(output.with_suffix('.lock.json').read_text())
            self.assertEqual(lock['viewerVersion'],'1.5.0')
            self.assertEqual(len(lock['outputSha256']),64)
            self.assertEqual(len(lock['rendererSha256']),64)

    def test_nested_preview_assets_resolve_relative_to_their_document(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);nested=root/'preview';nested.mkdir();styles=nested/'styles';styles.mkdir()
            (nested/'image.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
            (styles/'theme.css').write_text('body{background:url(../image.svg)}')
            path=nested/'index.html';path.write_text('<link rel="stylesheet" href="styles/theme.css"><img src="image.svg">')
            result=builder.inline_document(path,root)
            self.assertEqual(result.count('data:image/svg+xml;base64,'),2)

    def test_image_export_omits_html_messaging_and_has_a_valid_hash(self):
        import hashlib
        with tempfile.TemporaryDirectory() as directory:
            output=Path(directory)/'images.html'
            page=builder.build(ROOT/'examples/images.json',output)
            self.assertNotIn('postMessage(',page)
            self.assertEqual(json.loads(output.with_suffix('.lock.json').read_text())['outputSha256'],hashlib.sha256(page.encode()).hexdigest())

    def test_check_does_not_encode_media(self):
        with patch.object(builder,'data_uri',side_effect=AssertionError('check should not embed')):
            report=builder.check(ROOT/'examples/images.json')
            self.assertTrue(report['valid'])
            self.assertEqual(report['checks'],{'static':'passed','rendered':'not-run'})

    def test_copy_limits_warn_without_rejecting_a_complex_decision(self):
        data=self.fixture();data['steps'][0]['body']=[' '.join(['word']*70)]
        result=builder.validate(data)
        self.assertIn('long-copy',[warning['code'] for warning in builder.warnings_for(result)])

    def test_views_outside_the_scene_are_rejected(self):
        data=self.fixture();data['steps'][0]['view']={'mobile':{'x':690,'y':0,'width':100,'height':100}}
        with self.assertRaisesRegex(ValueError,'outside'):builder.validate(data)

    def test_standalone_design_is_hashed_and_does_not_include_the_viewer_bridge(self):
        import hashlib
        with tempfile.TemporaryDirectory() as directory:
            output=Path(directory)/'review.html'
            page=builder.build(ROOT/'examples/planner.json',output)
            design=Path(directory)/'review.designs/main.html'
            text=design.read_text()
            self.assertIn('review.designs/main.html',page)
            self.assertIn('design-state-data',text)
            self.assertIn('hashchange',text)
            self.assertNotIn('postMessage(',text)
            self.assertNotIn('id="walkthrough"',text)
            lock=json.loads(output.with_suffix('.lock.json').read_text())
            self.assertEqual(lock['fullDesigns']['review.designs/main.html'],hashlib.sha256(design.read_bytes()).hexdigest())

    def test_existing_full_design_link_is_preserved_and_can_be_disabled(self):
        for href in [False,'https://example.test/design']:
            with tempfile.TemporaryDirectory() as directory:
                root=Path(directory);data=self.fixture();data['preview']['openHref']=href
                source=root/'input.json';source.write_text(json.dumps(data))
                (root/'planner.html').write_text((ROOT/'examples/planner.html').read_text())
                builder.build(source,root/'review.html')
                self.assertFalse((root/'review.designs').exists())

    def test_source_preview_is_never_overwritten_by_export(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);data=self.fixture()
            (root/'planner.html').write_text((ROOT/'examples/planner.html').read_text())
            source=root/'input.json';source.write_text(json.dumps(data))
            original=(root/'planner.html').read_bytes()
            with self.assertRaisesRegex(ValueError,'overwrite source'):builder.build(source,root/'planner.html')
            self.assertEqual((root/'planner.html').read_bytes(),original)

    def test_chrome_theme_and_open_link_are_validated(self):
        data=self.fixture();data['chrome']={'theme':'dark'};builder.validate(data)
        data['chrome']['theme']='purple'
        with self.assertRaisesRegex(ValueError,'chrome.theme'):builder.validate(data)
        data=self.fixture();data['preview']['openHref']='javascript:alert(1)'
        with self.assertRaisesRegex(ValueError,'Unsafe'):builder.validate(data)

if __name__=='__main__':unittest.main()
