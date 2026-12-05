'use strict';

describe('DataAccessObject.find with referencesMany relations', function() {
  let db, Post, connector;
  let interceptedQuery;
  let originalAllDescriptor;

  before(function() {
    /* global getSchema:false */
    db = getSchema();

    db.define('Tag', {
      id: {type: Number, id: true},
      name: String,
    });

    db.define('Category', {
      id: {type: Number, id: true},
      name: String,
    });

    Post = db.define('Post', {
      id: {type: Number, id: true},
      title: String,
      tagIds: {type: Array, sqliteType: 'JSON'},
      categoryIds: {type: Array, sqliteType: 'JSON'},
    }, {
      relations: {
        tags: {
          type: 'referencesMany',
          model: 'Tag',
          keyFrom: 'tagIds',
        },
        categories: {
          type: 'referencesMany',
          model: 'Category',
          keyFrom: 'categoryIds',
        },
      },
    });
  });

  beforeEach(async function() {
    await db.automigrate();

    connector = db.connector;
    interceptedQuery = undefined;
  });

  afterEach(function() {
    if (originalAllDescriptor) {
      Object.defineProperty(connector, 'all', originalAllDescriptor);
    } else {
      delete connector.all;
    }

    originalAllDescriptor = undefined;
  });

  function interceptConnectorAll() {
    originalAllDescriptor = Object.getOwnPropertyDescriptor(
      connector,
      'all',
    );

    connector.all = function(model, query, options, cb) {
      interceptedQuery = query;
      cb(null, []);
    };
  }
  it('transforms inq conditions on referencesMany properties', async function() {
    interceptConnectorAll();

    const query = {
      where: {
        tagIds: {inq: [1, 2]},
      },
    };

    await Post.find(query, {model: Post});

    interceptedQuery.should.deepEqual({
      where: {
        tagIds: {jsonContains: [1, 2]},
      },
    });
  });
  it('transforms multiple referencesMany properties', async function() {
    interceptConnectorAll();

    const query = {
      where: {
        tagIds: {inq: [1, 2]},
        categoryIds: {inq: [3, 4]},
      },
    };

    await Post.find(query, {model: Post});

    interceptedQuery.should.deepEqual({
      where: {
        tagIds: {jsonContains: [1, 2]},
        categoryIds: {jsonContains: [3, 4]},
      },
    });
  });
  it('transforms nested and/or conditions', async function() {
    interceptConnectorAll();

    const query = {
      where: {
        and: [
          {tagIds: {inq: [1, 2]}},
          {
            or: [
              {categoryIds: {inq: [3, 4]}},
              {title: 'Example'},
            ],
          },
        ],
      },
    };

    await Post.find(query, {model: Post});

    interceptedQuery.should.deepEqual({
      where: {
        and: [
          {tagIds: {jsonContains: [1, 2]}},
          {
            or: [
              {categoryIds: {jsonContains: [3, 4]}},
              {title: 'Example'},
            ],
          },
        ],
      },
    });
  });
  it('does not transform inq conditions on non-referencesMany properties', async function() {
    interceptConnectorAll();

    const query = {
      where: {
        title: {inq: ['First', 'Second']},
      },
    };

    await Post.find(query, {model: Post});

    interceptedQuery.should.deepEqual(query);
  });
  it('does not transform non-inq operators on referencesMany properties', async function() {
    interceptConnectorAll();

    const query = {
      where: {
        tagIds: {eq: [1, 2]},
      },
    };

    await Post.find(query, {model: Post});

    interceptedQuery.should.deepEqual(query);
  });
  it('handles queries without options.model gracefully', async function() {
    interceptConnectorAll();

    const query = {
      where: {
        tagIds: {inq: [1, 2]},
      },
    };

    await Post.find(query);

    interceptedQuery.should.deepEqual({
      where: {
        tagIds: {jsonContains: [1, 2]},
      },
    });
  });
});
