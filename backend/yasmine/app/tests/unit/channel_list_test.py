# 2026-12-17, version 4.4.0-beta: ISTI, Xander
# Compare channel picker (issue #25): every channel epoch of an XML, with SNCL and dates.

import unittest
from collections import namedtuple
from datetime import datetime

from yasmine.app.handlers.xml_bldr import build_channel_list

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


if __name__ == '__main__':
    unittest.main()
