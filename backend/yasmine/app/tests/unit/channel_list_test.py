# 2026-12-17, version 4.4.0-beta: ISTI, Xander
# Compare channel picker (issue #25): every channel epoch of an XML, with SNCL and dates.

import unittest
from collections import namedtuple
from datetime import datetime

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from yasmine.app.enums.xml_node import XmlNodeEnum
from yasmine.app.handlers.xml_bldr import build_channel_list, load_channel_list_attrs
from yasmine.app.models import (
    XmlModel, XmlNodeAttrModel, XmlNodeAttrValModel, XmlNodeAttrWidgetModel, XmlNodeInstModel, XmlNodeModel,
)
from yasmine.app.models.base import Base

_Channel = namedtuple('_Channel', 'id parent_id start_date end_date')

PARENTS = {
    1: ('XX', None),
    2: ('AAA', 1),
    3: ('BBB', 1),
}


class ChannelListTest(unittest.TestCase):

    def test_sncl_dates_and_response(self):
        channels = [_Channel(10, 2, datetime(2020, 1, 1), datetime(2021, 1, 1))]
        attrs = [
            (10, 'response', None),
            (10, 'code', 'BHZ'),
            (10, 'location_code', '00'),
        ]
        self.assertEqual(build_channel_list(channels, PARENTS, attrs), [{
            'id': 10,
            'network': 'XX',
            'station': 'AAA',
            'location': '00',
            'channel': 'BHZ',
            'startDate': '2020-01-01T00:00:00',
            'endDate': '2021-01-01T00:00:00',
            'hasResponse': True,
        }])

    def test_every_epoch_is_listed_and_sorted(self):
        channels = [
            _Channel(12, 3, datetime(2020, 1, 1), None),
            _Channel(11, 2, datetime(2022, 1, 1), None),
            _Channel(10, 2, datetime(2020, 1, 1), datetime(2022, 1, 1)),
        ]
        attrs = [(i, 'code', 'BHZ') for i in (10, 11, 12)] + [(i, 'location_code', '') for i in (10, 11, 12)]
        result = build_channel_list(channels, PARENTS, attrs)
        self.assertEqual([x['id'] for x in result], [10, 11, 12])
        self.assertIsNone(result[1]['endDate'])

    def test_response_does_not_leak_between_channels(self):
        channels = [_Channel(10, 2, None, None), _Channel(11, 2, None, None)]
        attrs = [(10, 'response', None), (10, 'code', 'BHZ'), (11, 'code', 'BHN')]
        result = {x['id']: x for x in build_channel_list(channels, PARENTS, attrs)}
        self.assertTrue(result[10]['hasResponse'])
        self.assertFalse(result[11]['hasResponse'])

    def test_missing_codes_and_parents_become_empty(self):
        result = build_channel_list([_Channel(10, 99, None, None)], PARENTS, [])
        self.assertEqual(result[0]['network'], '')
        self.assertEqual(result[0]['station'], '')
        self.assertEqual(result[0]['location'], '')
        self.assertEqual(result[0]['channel'], '')
        self.assertIsNone(result[0]['startDate'])
        self.assertFalse(result[0]['hasResponse'])


class LoadChannelListAttrsTest(unittest.TestCase):

    def setUp(self):
        engine = create_engine('sqlite://')
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.db = sessionmaker(bind=engine)()
        self.addCleanup(self.db.close)
        self.db.add(XmlNodeAttrWidgetModel(id=1, name='widget'))
        self.db.add_all([XmlNodeModel(id=x, clazz='node') for x in (XmlNodeEnum.STATION, XmlNodeEnum.CHANNEL)])
        self.db.add_all([XmlModel(id=x, name='xml') for x in (7, 8)])
        self.db.flush()
        self.attr_ids = {}
        for attr_id, name in enumerate(('code', 'location_code', 'response', 'azimuth'), start=1):
            self.db.add(XmlNodeAttrModel(id=attr_id, name=name, widget_id=1))
            self.attr_ids[name] = attr_id
        self.db.flush()
        self._node(2, 7, XmlNodeEnum.STATION, code='AAA')
        self._node(10, 7, XmlNodeEnum.CHANNEL, code='BHZ', location_code='00', response='large', azimuth=90)
        self._node(11, 7, XmlNodeEnum.CHANNEL, code='LOG', location_code='')
        self._node(20, 8, XmlNodeEnum.CHANNEL, code='HHZ', location_code='', response='large')
        self.db.commit()
        self.statements = []
        event.listen(engine, 'before_cursor_execute',
                     lambda conn, cursor, statement, params, context, many:
                     self.statements.append((statement, params)))

    def _node(self, node_inst_id, xml_id, node_id, **values):
        self.db.add(XmlNodeInstModel(id=node_inst_id, xml_id=xml_id, node_id=node_id))
        self.db.flush()
        for name, value in values.items():
            attr_val = XmlNodeAttrValModel(node_inst_id=node_inst_id, attr_id=self.attr_ids[name])
            attr_val.value_obj = value
            self.db.add(attr_val)

    def test_only_codes_and_response_presence_of_the_xml_channels(self):
        self.assertCountEqual(load_channel_list_attrs(self.db, 7), [
            (10, 'code', 'BHZ'),
            (10, 'location_code', '00'),
            (10, 'response', None),
            (11, 'code', 'LOG'),
            (11, 'location_code', ''),
        ])

    def test_response_values_are_never_selected(self):
        load_channel_list_attrs(self.db, 7)
        response_queries = [sql for sql, params in self.statements if 'response' in params]
        self.assertEqual(len(response_queries), 1)
        self.assertNotIn('xml_node_attr_value.value', response_queries[0])


if __name__ == '__main__':
    unittest.main()
